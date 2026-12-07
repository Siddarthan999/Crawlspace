from fastapi import APIRouter, HTTPException
from sqlalchemy import select, func, delete
from sqlalchemy.orm import Session
from fastapi import Depends

from ..db import get_db
from ..crawler.normalize import clean_seed, host_key, host_of
from ..models import (BacklinkLookup, Crawl, Domain, Frontier, Issue, Link, LighthouseRun, OutlinkRun, Page,
                      Schedule, SitemapUrl)

router = APIRouter(prefix="/api/domains", tags=["domains"])


@router.get("")
def list_domains(db: Session = Depends(get_db)):
    doms = db.execute(select(Domain).order_by(Domain.host)).scalars().all()
    out = []
    for d in doms:
        crawls = db.execute(select(Crawl).where(Crawl.domain_id == d.id).order_by(Crawl.created_at.desc()).limit(8)).scalars().all()
        last = crawls[0] if crawls else None
        n_crawls = db.scalar(select(func.count()).select_from(Crawl).where(Crawl.domain_id == d.id))
        scores = [c.health_score for c in reversed(crawls) if c.health_score is not None]
        out.append(dict(
            id=d.id, host=d.host, created_at=d.created_at, crawl_count=n_crawls,
            is_running=any(c.status in ("queued", "running", "pausing", "stopping", "analyzing") for c in crawls[:1]),
            recent_scores=scores,
            last_crawl=(dict(id=last.id, status=last.status, health_score=last.health_score,
                              created_at=last.created_at, finished_at=last.finished_at,
                              stats=last.stats) if last else None),
        ))
    return out


@router.get("/running")
def running_domains(db: Session = Depends(get_db)):
    """Lightweight poll target for the sidebar — which domains currently have a crawl in flight."""
    rows = db.execute(
        select(Crawl.domain_id).where(Crawl.status.in_(["queued", "running", "pausing", "stopping", "analyzing"]))
    ).all()
    return sorted({r[0] for r in rows})


@router.get("/{domain_id}")
def get_domain(domain_id: int, db: Session = Depends(get_db)):
    d = db.get(Domain, domain_id)
    if not d:
        raise HTTPException(404, "Domain not found")
    return dict(id=d.id, host=d.host, created_at=d.created_at)


@router.delete("/{domain_id}")
def delete_domain(domain_id: int, db: Session = Depends(get_db)):
    d = db.get(Domain, domain_id)
    if not d:
        raise HTTPException(404, "Domain not found")
    res = purge_site(db, d.host)
    return {"deleted": True, "crawls_deleted": res["crawls"], **res}


def _purge_crawl(db: Session, cid: int):
    for model in (Issue, Link, Page, Frontier, SitemapUrl):
        db.execute(delete(model).where(model.crawl_id == cid))
    db.execute(delete(Crawl).where(Crawl.id == cid))


# ---------------------------------------------------------------- whole-site deletion
ACTIVE_STATUSES = {"queued", "running", "pausing", "stopping", "analyzing"}


def _host(url: str | None) -> str:
    return host_key((host_of(clean_seed(url)) or "").lower()) if url else ""


def _collect(db: Session, host: str) -> dict:
    """Everything stored for one site. A site is identified by its host, so a Lighthouse run on
    example.com/blog/post and a crawl of www.example.com belong to the same site."""
    h = host_key(host.lower())
    dom = db.execute(select(Domain).where(Domain.host == h)).scalar_one_or_none()
    crawls = db.execute(select(Crawl.id, Crawl.status).where(Crawl.domain_id == dom.id)).all() if dom else []
    lighthouse = [r[0] for r in db.execute(select(LighthouseRun.id, LighthouseRun.url)).all() if _host(r[1]) == h]
    outlinks = [r[0] for r in db.execute(select(OutlinkRun.id, OutlinkRun.host, OutlinkRun.url)).all() if (r[1] or _host(r[2])) == h]
    backlinks = [r[0] for r in db.execute(select(BacklinkLookup.id, BacklinkLookup.host, BacklinkLookup.target)).all() if (r[1] or _host(r[2])) == h]
    schedules = [s.id for s in db.execute(select(Schedule)).scalars().all()
                 if (s.seeds and _host(s.seeds[0]) == h) or (dom and s.domain_id == dom.id)]
    return dict(host=h, domain=dom, crawls=crawls, lighthouse=lighthouse, outlinks=outlinks, backlinks=backlinks, schedules=schedules)


def site_footprint(db: Session, host: str) -> dict:
    c = _collect(db, host)
    return dict(host=c["host"], domain=c["domain"] is not None, crawls=len(c["crawls"]),
                active_crawls=sum(1 for _, st in c["crawls"] if st in ACTIVE_STATUSES),
                lighthouse=len(c["lighthouse"]), outlinks=len(c["outlinks"]),
                backlinks=len(c["backlinks"]), schedules=len(c["schedules"]))


def _delete_ids(db: Session, model, ids: list[int]):
    for i in range(0, len(ids), 500):  # stay well under SQLite's bound-parameter limit
        db.execute(delete(model).where(model.id.in_(ids[i:i + 500])))


def purge_site(db: Session, host: str) -> dict:
    """Deletes a site and everything attached to it: crawls (with their pages, links and issues),
    Lighthouse audits, link scans, backlink lookups and schedules. Schedules matter — left behind,
    the scheduler would quietly recreate the site at its next run."""
    c = _collect(db, host)
    if any(st in ACTIVE_STATUSES for _, st in c["crawls"]):
        raise HTTPException(409, f"A crawl of {c['host']} is still running — stop it first, then delete the site.")
    for cid, _ in c["crawls"]:
        _purge_crawl(db, cid)
    if c["domain"] is not None:
        db.execute(delete(Domain).where(Domain.id == c["domain"].id))
    _delete_ids(db, LighthouseRun, c["lighthouse"])
    _delete_ids(db, OutlinkRun, c["outlinks"])
    _delete_ids(db, BacklinkLookup, c["backlinks"])
    _delete_ids(db, Schedule, c["schedules"])
    db.commit()
    return dict(host=c["host"], domain=c["domain"] is not None, crawls=len(c["crawls"]), lighthouse=len(c["lighthouse"]),
                outlinks=len(c["outlinks"]), backlinks=len(c["backlinks"]), schedules=len(c["schedules"]))
