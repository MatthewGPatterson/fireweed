/**
 * The peek panel beside the map on large screens: the selected meadow's stage, what's flowering, any notice, Open
 * meadow and Plan a visit (build spec: Interactions, Map; large Discover board).
 */
import { useMemo } from 'react';
import { Link } from 'react-router';
import { Icon, IconButton, StatusBadge, StatusGlyph } from '../../ds/components.tsx';
import { ButtonLink, PhotoCredit } from '../../components/page.tsx';
import { driveText } from '../../components/meadows.tsx';
import { ConditionsNoticeView, floweringHeading, StageCard } from '../meadow/sections.tsx';
import { badgeStage, STAGE_WORD } from '../../lib/bloom.ts';
import { photoUrl, type CoreData } from '../../lib/data.ts';
import type { MeadowView } from '../../lib/derive.ts';
import { shortDate } from '../../lib/dates.ts';
import type { MeadowFlower } from '../../lib/types.ts';

/** What a flower row says after its stage: this week's sightings, else when it's expected or was last seen. */
function flowerMeta(f: MeadowFlower): string {
  if (f.sightingsThisWeek) return `${f.sightingsThisWeek} ${f.sightingsThisWeek === 1 ? 'sighting' : 'sightings'}`;
  if (f.usually) return `expected ${f.usually}`;
  return f.lastSeen ? `last seen ${shortDate(f.lastSeen)}` : 'not seen yet';
}

export function MapPeek({ v, data, areaName, onClose }: { v: MeadowView; data: CoreData; areaName: string; onClose: () => void }) {
  const id = v.meadow.id;
  const stage = badgeStage(v.status.stage);
  const species = useMemo(() => new Map(data.species.species.map((s) => [s.id, s])), [data.species.species]);
  const entry = data.flowers?.meadows[id];
  const flowers = (entry?.species ?? []).filter((f) => species.has(f.id)).slice(0, 4);
  const notices = v.conditions?.notices ?? [];
  const titleId = `peek-${id}`;
  return (
    <aside className="disc-peek" aria-labelledby={titleId}>
      <div className="peek-photo">
        {v.meadow.photo ? <img src={photoUrl(v.meadow.photo.file)} alt={v.meadow.photo.alt} /> : <span className="thumb-ph" aria-hidden="true" />}
        <span className="peek-photo-scrim" aria-hidden="true" />
        <StatusBadge status={stage} className="peek-badge" />
        <IconButton icon="x" label="Close" variant="glass" className="peek-close" onClick={onClose} />
      </div>
      <p className="caption muted peek-park">{v.meadow.park}</p>
      <h2 className="title-lg peek-name" id={titleId}>
        {v.meadow.name}
      </h2>
      {v.driveMinutes != null && (
        <p className="body-sm muted peek-drive">
          <Icon name="clock" size={18} />
          {driveText(v, true)} from {areaName}
        </p>
      )}
      <StageCard v={v} asOf={data.status.asOf} heading="h3" why={false} />
      {flowers.length > 0 && (
        <section className="peek-flowers" aria-labelledby={`${titleId}-fl`}>
          <div className="peek-head">
            <h3 className="title-sm" id={`${titleId}-fl`}>
              {floweringHeading(v)}
            </h3>
            {entry!.speciesThisSeason > flowers.length && (
              <Link to={`/meadows/${id}/flowers`} className="caption muted peek-all">
                All {entry!.speciesThisSeason}
              </Link>
            )}
          </div>
          <ul className="peek-flower-list">
            {flowers.map((f) => {
              const s = species.get(f.id)!;
              return (
                <li key={f.id}>
                  <Link to={`/flowers/${s.id}`} className="peek-flower">
                    <img src={photoUrl(s.photo.file)} alt="" loading="lazy" />
                    <span className="peek-flower-text">
                      <span className="body peek-flower-name">{s.common}</span>
                      <span className="body-sm muted peek-flower-meta">
                        <span className={`tone-${f.stage}`}>
                          <StatusGlyph status={f.stage} size={14} />
                        </span>
                        <span>
                          <span className="peek-flower-stage">{STAGE_WORD[f.stage]}</span> · {flowerMeta(f)}
                        </span>
                      </span>
                    </span>
                    <Icon name="chevron-right" size={20} className="muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {notices.map((n) => (
        <ConditionsNoticeView key={n.title} n={n} className="peek-notice" />
      ))}
      <PhotoCredit photo={v.meadow.photo} className="peek-credit" />
      <div className="peek-actions">
        <ButtonLink to={`/meadows/${id}`} size="lg" className="peek-open">
          Open meadow
        </ButtonLink>
        <ButtonLink to={`/meadows/${id}/plan`} variant="primary" icon="calendar" size="lg" className="peek-plan">
          Plan a visit
        </ButtonLink>
      </div>
    </aside>
  );
}
