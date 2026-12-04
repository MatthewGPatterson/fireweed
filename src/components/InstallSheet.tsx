/** "Install Fireweed": offered once, after the first save, so saved meadows stay put (build spec: InstallApp). */
import { useEffect, useId, useState } from 'react';
import { Button, Icon, IconButton } from '../ds/components.tsx';
import { useLayout } from '../app/layout.ts';
import { assetUrl } from '../lib/data.ts';
import { isAppleMobile, isInstalled, keepStorage, promptInstall, useCanPrompt } from '../lib/install.ts';
import { getSettings, setSetting } from '../lib/settings.ts';
import { Dialog } from './Dialog.tsx';

export function InstallOffer() {
  const [open, setOpen] = useState(false);
  const canPrompt = useCanPrompt();
  useEffect(() => {
    const onFirst = () => {
      keepStorage();
      // An artifact preview can't be installed as the app.
      if (import.meta.env.VITE_TARGET === 'artifact' || isInstalled() || getSettings().installAsked) return;
      setSetting('installAsked', true);
      // Without an install prompt or Safari's Share menu there's nothing to offer.
      if (canPrompt || isAppleMobile()) setOpen(true);
    };
    window.addEventListener('fireweed:first-save', onFirst);
    return () => window.removeEventListener('fireweed:first-save', onFirst);
  }, [canPrompt]);
  if (!open) return null;
  return <InstallSheet canPrompt={canPrompt} onClose={() => setOpen(false)} />;
}

function InstallSheet({ canPrompt, onClose }: { canPrompt: boolean; onClose: () => void }) {
  const layout = useLayout();
  const titleId = useId();
  return (
    <Dialog onClose={onClose} labelledBy={titleId} sheet={layout === 'phone'} className="install-dialog">
      <div className="dialog-head install-head">
        <img src={assetUrl('icons/icon-192.png')} alt="" width={56} height={56} className="install-icon" />
        <div className="grow">
          <h2 className="title-md" id={titleId}>
            Install Fireweed
          </h2>
          <p className="body-sm muted">So your saved meadows stay put.</p>
        </div>
        <IconButton icon="x" label="Close" variant="surface" onClick={onClose} />
      </div>
      <p className="body-sm muted">Browsers can clear what websites save if you don’t visit for a while. Installed, Fireweed keeps your saved meadows and plans.</p>
      <ul className="set-list install-why">
        <li className="set-row">
          <Icon name="wifi-off" size={20} className="set-icon" />
          <span className="set-text">
            <span className="body-sm">Opens without signal</span>
            <span className="caption muted">The last bloom status for every meadow.</span>
          </span>
        </li>
        <li className="set-row">
          <Icon name="smartphone" size={20} className="set-icon" />
          <span className="set-text">
            <span className="body-sm">Opens from your home screen</span>
            <span className="caption muted">Full screen, like any other app.</span>
          </span>
        </li>
      </ul>
      {canPrompt ? (
        <Button
          variant="primary"
          size="lg"
          icon="square-plus"
          block
          onClick={async () => {
            await promptInstall();
            onClose();
          }}
        >
          Install
        </Button>
      ) : (
        <p className="body-sm install-ios">
          <Icon name="square-plus" size={18} /> In Safari, tap Share, then Add to Home Screen.
        </p>
      )}
      <button type="button" className="text-link label install-later" onClick={onClose}>
        Not now
      </button>
    </Dialog>
  );
}
