/** The whole screen for the page, where the browser and whoever has framed the page allow it. */
import { useEffect, useState } from 'preact/hooks';

export const canFill = (): boolean => document.fullscreenEnabled === true;

/** Not kept: no page may begin with it. */
export function useFullScreen(): [isOn: boolean, set: (wanted: boolean) => void] {
  const [isOn, setOn] = useState(document.fullscreenElement !== null);
  useEffect(() => {
    const changed = () => setOn(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);
  return [isOn, (wanted) => void (wanted ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => undefined)];
}
