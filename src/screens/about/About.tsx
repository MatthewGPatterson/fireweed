/** About and legal: how bloom status works, privacy and data, the accessibility statement, policy, terms, licences, photo credits. */
import { Suspense, use, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { Icon, StatusGlyph, type IconName } from '../../ds/components.tsx';
import { useLayout } from '../../app/layout.ts';
import { NotFound } from '../../app/Placeholder.tsx';
import { BackButton, ButtonLink, PageTitle, useTitle } from '../../components/page.tsx';
import { FLOWERING_PEOPLE, LIVE_PEOPLE, STAGE_WORD } from '../../lib/bloom.ts';
import { loadCore } from '../../lib/data.ts';
import { countWord, creditNote, cx, licenceUrl } from '../../lib/format.ts';
import type { Photo } from '../../lib/types.ts';
import { Group, LinkList, NoteCard } from '../settings/controls.tsx';
import { VERSION } from '../settings/Settings.tsx';
import '../settings/settings.css';
import './about.css';

const PAGES: Record<string, () => ReactNode> = {
  'how-bloom-works': HowBloom,
  privacy: AboutPrivacy,
  accessibility: AccessibilityStatement,
  'privacy-policy': PrivacyPolicy,
  terms: Terms,
  licences: Licences,
  photos: PhotoCredits,
};

export function AboutPage() {
  const { page = '' } = useParams();
  const Page = PAGES[page];
  return Page ? <Page /> : <NotFound />;
}

function AboutLayout({ title, sub, lead, caption, children, wide }: { title: string; sub: string; lead?: string; caption?: string; children: ReactNode; wide?: boolean }) {
  const layout = useLayout();
  useTitle(title.replace(/\.$/, ''));
  return (
    <div className={cx('page set-page about-page', `is-${layout}`)}>
      <div className="set-wrap">
        <div className="set-intro">
          <BackButton fallback="/settings" />
          <PageTitle title={title} sub={sub} className={layout === 'phone' ? 'is-phone' : undefined} />
          {caption && <p className="caption muted about-caption">{caption}</p>}
          {lead && <p className="body-sm about-lead">{lead}</p>}
        </div>
        <div className={cx('set-body set-columns about-body', wide && 'is-wide')}>{children}</div>
      </div>
    </div>
  );
}

function IconList({ items }: { items: { icon: IconName; title: string; text?: string }[] }) {
  return (
    <ul className="set-list icon-list">
      {items.map((i) => (
        <li key={i.title} className="set-row">
          <Icon name={i.icon} size={20} className="set-icon" />
          <span className="set-text">
            <span className="body-sm about-item-title">{i.title}</span>
            {i.text && <span className="caption muted">{i.text}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ext(to: string, label: string, note: string, icon?: IconName) {
  return icon ? { to, label, note, icon, external: true } : { to, label, note, external: true };
}

/* ---------- How bloom status works ---------- */

function HowBloom() {
  const steps = [
    { title: 'Usual timing first', text: 'How many people posted plants in flower at the meadow each week, from 2016 to 2025, sets its usual stages.' },
    { title: 'This week, when enough people post', text: `When ${LIVE_PEOPLE} or more people post at a meadow in 7 days, you see their sightings, marked Seen this week.` },
    { title: 'Moved only by flowering tags', text: `A stage moves early or late only when ${FLOWERING_PEOPLE} or more people tag flowers or fruit in 14 days.` },
  ];
  const stages = [
    { s: 'not-yet', text: 'Before the meadow usually starts.' },
    { s: 'starting', text: 'The first flowers are usually out.' },
    { s: 'peak', text: 'The meadow’s usual best weeks. The best time to go.' },
    { s: 'fading', text: 'Flowers are usually going to seed.' },
  ] as const;
  return (
    <AboutLayout title="How bloom status works." sub="Built from hikers’ sightings." lead="Every status starts from when each meadow usually blooms, worked out from sightings hikers post to iNaturalist.">
      <Group title="How we count" id="hb-count">
        <ol className="set-list steps">
          {steps.map((st, i) => (
            <li key={st.title} className="set-row step">
              <span className="step-num" aria-hidden="true">
                {i + 1}
              </span>
              <span className="set-text">
                <span className="label">{st.title}</span>
                <span className="caption muted">{st.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </Group>
      <div className="about-notes">
        <NoteCard icon="calendar" title="What likely means">
          Dates marked likely come from the usual timing. Weather can move them by a week or more.
        </NoteCard>
        <NoteCard icon="users" title="Where it can be wrong">
          Most meadows get too few sightings to show this week’s. Those show the usual timing, and say so.
        </NoteCard>
      </div>
      <Group title="The four stages" id="hb-stages">
        <div className="set-card">
          <SeasonCurve />
          <ul className="stage-rows">
            {stages.map((x) => (
              <li key={x.s}>
                <span className="stage-rows-name label">
                  <span className={`tone-${x.s}`}>
                    <StatusGlyph status={x.s} size={12} />
                  </span>
                  {STAGE_WORD[x.s]}
                </span>
                <span className="caption muted">{x.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <ButtonLink to="/feedback?about=wrong-status" icon="flag" block className="about-action">
          Report a wrong status
        </ButtonLink>
      </Group>
    </AboutLayout>
  );
}

/** A usual season at one meadow: sightings rise to a peak and fall, with the peak weeks shaded. */
function SeasonCurve() {
  const W = 300;
  const H = 96;
  const base = 84;
  const y = (x: number) => base - 70 * Math.exp(-(((x - 150) / 42) ** 2));
  const pts = Array.from({ length: 61 }, (_, i) => {
    const x = (i / 60) * W;
    return `${x.toFixed(1)},${y(x).toFixed(1)}`;
  });
  const area = `M0,${base} L${pts.join(' L')} L${W},${base} Z`;
  return (
    <figure className="season" role="img" aria-label="A season of sightings rises from Not yet through Starting to Peak near the high point, then drops through Fading.">
      <div className="season-key caption" aria-hidden="true">
        {(['not-yet', 'starting', 'peak', 'fading'] as const).map((s) => (
          <span key={s}>
            <span className={`tone-${s}`}>
              <StatusGlyph status={s} size={10} />
            </span>
            {STAGE_WORD[s]}
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <clipPath id="season-under">
            <path d={area} />
          </clipPath>
        </defs>
        <rect x="126" y="0" width="48" height={base} className="season-peak" clipPath="url(#season-under)" />
        <path d={`M${pts.join(' L')}`} className="season-line" vectorEffect="non-scaling-stroke" />
        <line x1="0" x2={W} y1={base} y2={base} className="season-base" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="caption muted" aria-hidden="true">
        A usual season at one meadow
      </figcaption>
    </figure>
  );
}

/* ---------- Privacy and data ---------- */

function AboutPrivacy() {
  return (
    <AboutLayout title="Privacy and data." sub="What we use, and why.">
      <Group title="Your data" id="ap-data">
        <IconList
          items={[
            { icon: 'navigation', title: 'Location', text: 'Only while you use the app, to pick your nearest home area. It never leaves your device.' },
            { icon: 'bookmark', title: 'Saved meadows and settings', text: 'Kept in this browser on your device. There’s no account, so nothing comes to us.' },
            { icon: 'message-square', title: 'Feedback', text: 'The only thing Fireweed sends, and only when you press Send.' },
          ]}
        />
      </Group>
      <Group title="Where the data comes from" id="ap-sources">
        <LinkList
          rows={[
            ext('https://www.inaturalist.org', 'iNaturalist', 'Flowering sightings and observer photos'),
            ext('https://bcparks.ca', 'BC Parks', 'Provincial park advisories and closures'),
            ext('https://parks.canada.ca', 'Parks Canada', 'National park trail and road conditions'),
            ext('https://www.naturalearthdata.com', 'Natural Earth', 'Rivers, lakes, roads and borders on the map'),
            ext('https://www.openstreetmap.org/copyright', 'OpenStreetMap', 'Roads, trailheads and drive times'),
            ext('https://www.pexels.com', 'Pexels', 'Sample photos in this prototype'),
          ]}
        />
      </Group>
      <Group title="Legal" id="ap-legal">
        <LinkList
          rows={[
            { to: '/about/privacy-policy', icon: 'shield', label: 'Privacy policy' },
            { to: '/about/terms', icon: 'file-text', label: 'Terms of use' },
            { to: '/about/licences', icon: 'copyright', label: 'Open-source licences' },
          ]}
        />
        <p className="caption muted about-foot">{VERSION}</p>
      </Group>
    </AboutLayout>
  );
}

/* ---------- Accessibility statement ---------- */

function AccessibilityStatement() {
  return (
    <AboutLayout
      title="Accessibility statement."
      sub="What we test, and what falls short."
      caption="Sample for this prototype: test the built app before release, then date this page."
      lead="We aim to meet WCAG 2.2 at level AA on phones, tablets and computers. Here’s what we test and what still falls short."
    >
      <Group title="How we test" id="as-how">
        <IconList
          items={[
            { icon: 'audio-lines', title: 'VoiceOver on iPhone and Mac' },
            { icon: 'audio-lines', title: 'TalkBack on Android' },
            { icon: 'audio-lines', title: 'NVDA with Firefox on Windows' },
            { icon: 'keyboard', title: 'Keyboard only, no mouse' },
            { icon: 'zoom-in', title: 'Text at 200%, zoom to 400%' },
            { icon: 'contrast', title: 'Reduce motion and high contrast' },
          ]}
        />
      </Group>
      <Group title="Known issues" id="as-issues">
        <IconList
          items={[
            { icon: 'circle-alert', title: 'Map pins can sit close together', text: 'In busy areas they’re hard to pick by touch. The list beside the map has every meadow.' },
            { icon: 'circle-alert', title: 'Some photos have short descriptions', text: 'iNaturalist photos come with the observer’s notes. Where there are none, we name the flower.' },
          ]}
        />
      </Group>
      <Group title="Found a barrier?" id="as-barrier">
        <div className="set-card">
          <p className="body-sm muted">Tell us what happened and on which device. We reply within 5 working days.</p>
          <ButtonLink to="/feedback?about=broken" icon="message-square" block>
            Report a barrier
          </ButtonLink>
        </div>
      </Group>
    </AboutLayout>
  );
}

/* ---------- Privacy policy and terms ---------- */

function Short({ items }: { items: string[] }) {
  return (
    <div className="set-card short">
      <h2 className="label">The short version</h2>
      <ul>
        {items.map((t) => (
          <li key={t} className="body-sm">
            <Icon name="check" size={16} />
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="legal-section">
      <h2 className="title-sm">{title}</h2>
      {children}
    </section>
  );
}

const SAMPLE = 'Sample for this prototype · Updated Dec 3, 2026';

function PrivacyPolicy() {
  return (
    <AboutLayout title="Privacy policy." sub="In plain words." caption={SAMPLE}>
      <Short items={['No account, no ads, no tracking.', 'Your location never leaves your device.', 'What you save stays on this device.']} />
      <Section title="What we keep">
        <p className="body-sm muted">Nothing about you on our side. There’s no account to make.</p>
        <p className="body-sm muted">Your saved meadows, plans and settings are stored in this browser on your device.</p>
        <p className="body-sm muted">If you send feedback, we keep your note, and the page you sent it from if you include it, so we can read it.</p>
      </Section>
      <Section title="What we use it for">
        <p className="body-sm muted">Your device uses them to sort meadows, work out drive times from your home area and remember your choices. They’re never sent to us.</p>
      </Section>
      <Section title="Who else sees it">
        <p className="body-sm muted">Amazon Web Services, which serves the map’s terrain, and iNaturalist, which serves observers’ photos. Like any website, they see your IP address when these load.</p>
        <p className="body-sm muted">GitHub Pages, which serves the app and logs visitors’ IP addresses for security.</p>
      </Section>
      <Section title="How long we keep it">
        <p className="body-sm muted">We keep nothing else. What’s on your device stays until you clear this site’s data or remove the app.</p>
      </Section>
      <Section title="Your choices">
        <p className="body-sm muted">Turn location off in your device’s settings at any time and pick a home area instead. Clearing this site’s data removes everything Fireweed saved.</p>
      </Section>
      <Section title="Questions">
        <p className="body-sm muted">Write to hello@fireweed.example. If this policy changes, we’ll tell you in the app before it takes effect.</p>
      </Section>
    </AboutLayout>
  );
}

function Terms() {
  return (
    <AboutLayout title="Terms of use." sub="The short version first." caption={SAMPLE}>
      <Short items={['Bloom status is a forecast, not a promise.', 'Check park advisories and the weather before you go.', 'Photos stay with the people who took them.']} />
      <Section title="Bloom status is a forecast">
        <p className="body-sm muted">It comes from hikers’ sightings and past seasons, and it can be wrong. Check BC Parks and Parks Canada for closures, fire bans and trail conditions before you go.</p>
      </Section>
      <Section title="You’re responsible out there">
        <p className="body-sm muted">Mountain weather changes fast. Plan for it, stay on the trail, and carry a map that doesn’t need a signal.</p>
      </Section>
      <Section title="Photos and data">
        <p className="body-sm muted">Sightings and photos come from iNaturalist observers. Each photo keeps the licence its observer chose, with credit beside it.</p>
      </Section>
      <Section title="Fair use">
        <p className="body-sm muted">Don’t copy the app’s data in bulk or flood it with requests. Bloom data comes from iNaturalist observers under their licences.</p>
      </Section>
      <Section title="Changes">
        <p className="body-sm muted">We may update these terms. We’ll tell you in the app first. You can stop using Fireweed at any time.</p>
      </Section>
      <Section title="Questions">
        <p className="body-sm muted">Write to hello@fireweed.example.</p>
      </Section>
    </AboutLayout>
  );
}

/* ---------- Licences ---------- */

function Licences() {
  return (
    <AboutLayout title="Open-source licences." sub="What Fireweed is built with." lead="Thanks to the people who make these and share them.">
      <div>
        <LinkList
        label="Licences"
        rows={[
          { to: '/about/photos', label: 'Photo credits', note: 'Who took each meadow and flower photo, and its licence', icon: 'camera' },
          ext('https://github.com/rsms/inter/blob/master/LICENSE.txt', 'Inter and Inter Display', 'Typeface · SIL Open Font License 1.1', 'type'),
          ext('https://lucide.dev/license', 'Lucide', 'Icons · ISC License', 'leaf'),
          ext('https://www.naturalearthdata.com/about/terms-of-use/', 'Natural Earth', 'Map data · Public domain', 'map'),
          ext('https://www.openstreetmap.org/copyright', 'OpenStreetMap', 'Roads, trailheads and drive times · Open Database License', 'route'),
          ext('https://github.com/protomaps/basemaps/blob/main/LICENSE.md', 'Protomaps', 'Map tiles and styles · BSD 3-Clause License', 'map'),
          ext('https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt', 'MapLibre GL JS', 'The map itself · BSD 3-Clause License', 'map-pin'),
          ext('https://github.com/tilezen/joerd/blob/master/docs/attribution.md', 'Terrain Tiles', 'Hillshade on the map · Open data, credited by source', 'mountain'),
          ext('https://github.com/notofonts/latin-greek-cyrillic/blob/main/OFL.txt', 'Noto Sans', 'Map labels · SIL Open Font License 1.1', 'type'),
          ext('https://github.com/facebook/react/blob/main/LICENSE', 'React and React Router', 'The app’s framework · MIT License', 'file-text'),
          ext('https://www.inaturalist.org/pages/terms', 'iNaturalist observations', 'Sightings and photos · the licence each observer chose', 'camera'),
          ext('https://www.pexels.com/license/', 'Pexels', 'Sample photos in this prototype · Pexels License', 'camera'),
          ext('https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia', 'Wikimedia Commons', 'Meadow photos · CC BY and CC BY-SA, listed under Photo credits', 'camera'),
        ]}
      />
        <p className="caption muted about-foot">{VERSION}</p>
      </div>
    </AboutLayout>
  );
}

/* ---------- Photo credits ---------- */

/** Who took each meadow and flower photo, under what licence, with the original one tap away: the credit the licences ask for, kept off the pages that show the photos. */
function PhotoCredits() {
  return (
    <AboutLayout
      title="Photo credits."
      sub="Who took the photos."
      lead="Each photo is cropped and colour-graded to match the others. Open a row to see the original."
      wide
    >
      <Suspense fallback={<div aria-busy="true" />}>
        <PhotoCreditLists />
      </Suspense>
    </AboutLayout>
  );
}

function PhotoCreditLists() {
  const data = use(loadCore());
  const rows = (items: { name: string; photo?: Photo }[]) =>
    items.flatMap(({ name, photo }) => (photo?.credit && photo.source ? [ext(photo.source, name, creditNote(photo))] : []));
  const photos = [...data.meadows.meadows.map((m) => m.photo), ...data.species.species.map((s) => s.photo)];
  const shareAlike = photos.filter((p) => p?.licence?.startsWith('CC BY-SA')).length;
  const used = new Map<string, number>();
  for (const p of photos) if (p?.licence) used.set(p.licence, (used.get(p.licence) ?? 0) + 1);
  const licences = [...used].sort(([a], [b]) => a.localeCompare(b)).flatMap(([licence, n]) => {
    const url = licenceUrl(licence);
    return url ? [ext(url, licence, `${n} ${n === 1 ? 'photo' : 'photos'}`, 'file-text')] : [];
  });
  return (
    <>
      <Group title="Meadows" id="pc-meadows">
        <LinkList label="Meadow photos" rows={rows(data.meadows.meadows.map((m) => ({ name: m.name, photo: m.photo })))} />
      </Group>
      <Group title="Flowers" id="pc-flowers">
        <LinkList label="Flower photos" rows={rows(data.species.species.map((s) => ({ name: s.common, photo: s.photo })))} />
      </Group>
      <Group title="Licences" id="pc-licences">
        <LinkList label="Photo licences" rows={licences} />
        {shareAlike > 0 && (
          <p className="caption muted about-foot">
            {countWord(shareAlike)} {shareAlike === 1 ? 'photo is' : 'photos are'} shared under CC BY-SA, so {shareAlike === 1 ? 'its edited version is' : 'their edited versions are'} too.
          </p>
        )}
      </Group>
    </>
  );
}
