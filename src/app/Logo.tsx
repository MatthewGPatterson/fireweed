import { assetUrl } from '../lib/data.ts';

/**
 * The app's chrome uses the one-colour logo: mono ash in the dark theme, mono charcoal in the light theme
 * (design system: Logo). Both images are in the page; CSS shows the one that suits the theme.
 */
export function Logo({ kind = 'horizontal', height = 24, onPhoto }: { kind?: 'horizontal' | 'symbol'; height?: number; onPhoto?: boolean }) {
  // Over a photo, the colour lockup for dark backgrounds, whatever the theme.
  if (onPhoto) return <img className="logo" src={assetUrl('logo/fireweed-horizontal-colour-on-dark.svg')} alt="Fireweed" height={height} style={{ height }} />;
  return (
    <span className="logo" style={{ height }}>
      <img className="logo-on-dark" src={assetUrl(`logo/fireweed-${kind}-mono-ash.svg`)} alt="Fireweed" height={height} />
      <img className="logo-on-light" src={assetUrl(`logo/fireweed-${kind}-mono-charcoal.svg`)} alt="Fireweed" height={height} />
    </span>
  );
}
