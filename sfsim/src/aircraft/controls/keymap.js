// Flight key map (agent P) — the single source of truth for flight keys (ARCHITECTURE §7).
// H's help screen reads engine.aircraft.keymap (= FLIGHT_KEYMAP). Keys are KeyboardEvent.code values;
// "Shift+X" means X with Shift held. `action` ids match the aliases in src/ui/help.js.

export const FLIGHT_KEYMAP = [
  { action: 'pitch', keys: ['ArrowUp', 'ArrowDown', 'Numpad8', 'Numpad2'], label: 'Pitch down / up', labels: { en: 'Pitch down / up', tr: 'Burun aşağı / yukarı' } },
  { action: 'roll', keys: ['ArrowLeft', 'ArrowRight', 'Numpad4', 'Numpad6'], label: 'Roll left / right', labels: { en: 'Roll left / right', tr: 'Sola / sağa yatış' } },
  { action: 'rudder', keys: ['KeyZ', 'KeyX', 'Numpad0', 'NumpadEnter'], label: 'Rudder left / right (nose wheel)', labels: { en: 'Rudder left / right (nose wheel)', tr: 'İstikamet dümeni sol / sağ (burun tekeri)' } },
  { action: 'throttle', keys: ['PageUp', 'PageDown', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract'], label: 'Throttle up / down (hold)', labels: { en: 'Throttle up / down (hold)', tr: 'Gaz artır / azalt (basılı tut)' } },
  { action: 'throttleFull', keys: ['Shift+PageUp', 'Shift+PageDown'], label: 'Throttle full / idle', labels: { en: 'Throttle full / idle', tr: 'Tam gaz / rölanti' } },
  { action: 'flaps', keys: ['BracketLeft', 'BracketRight'], label: 'Flaps up / down one notch', labels: { en: 'Flaps up / down one notch', tr: 'Flap bir kademe yukarı / aşağı' } },
  { action: 'gear', keys: ['KeyG'], label: 'Landing gear up / down', labels: { en: 'Landing gear up / down', tr: 'İniş takımı aç / kapa' } },
  { action: 'brakes', keys: ['KeyB', 'Period'], label: 'Wheel brakes (hold)', labels: { en: 'Wheel brakes (hold)', tr: 'Tekerlek frenleri (basılı tut)' } },
  { action: 'parkingBrake', keys: ['Shift+KeyB'], label: 'Parking brake', labels: { en: 'Parking brake', tr: 'Park freni' } },
  { action: 'speedbrake', keys: ['Slash'], label: 'Speed brake / spoilers', labels: { en: 'Speed brake / spoilers', tr: 'Hava freni / spoyler' } },
  { action: 'trim', keys: ['Home', 'End', 'Numpad7', 'Numpad1'], label: 'Elevator trim nose down / up', labels: { en: 'Elevator trim nose down / up', tr: 'Yükseliş trimi burun aşağı / yukarı' } },
  { action: 'engine', keys: ['KeyE'], label: 'Engine auto-start / shut down', labels: { en: 'Engine auto-start / shut down', tr: 'Motor otomatik çalıştır / durdur' } },
  { action: 'lights', keys: ['KeyL'], label: 'Exterior lights', labels: { en: 'Exterior lights', tr: 'Dış ışıklar' } },
  { action: 'autopilot', keys: ['KeyA'], label: 'Autopilot (hold heading + altitude)', labels: { en: 'Autopilot (hold heading + altitude)', tr: 'Otopilot (başı ve irtifayı koru)' } },
  { action: 'reset', keys: ['Shift+KeyR', 'KeyR'], label: 'Reset flight (R when crashed/paused)', labels: { en: 'Reset flight (R when crashed/paused)', tr: 'Uçuşu sıfırla (kaza/duraklatmada R)' } },
];

/** Codes used by flight actions (for quick lookups / conflict checks). */
export const FLIGHT = {
  pitchDown: ['ArrowUp', 'Numpad8'], pitchUp: ['ArrowDown', 'Numpad2'],
  rollLeft: ['ArrowLeft', 'Numpad4'], rollRight: ['ArrowRight', 'Numpad6'],
  yawLeft: ['KeyZ', 'Numpad0'], yawRight: ['KeyX', 'NumpadEnter'],
  throttleUp: ['PageUp', 'Equal', 'NumpadAdd'], throttleDown: ['PageDown', 'Minus', 'NumpadSubtract'],
  flapsUp: ['BracketLeft'], flapsDown: ['BracketRight'],
  gear: ['KeyG'], brakes: ['KeyB', 'Period'], speedbrake: ['Slash'],
  trimDown: ['Home', 'Numpad7'], trimUp: ['End', 'Numpad1'],
  engine: ['KeyE'], lights: ['KeyL'], autopilot: ['KeyA'], reset: ['KeyR'],
};

/** Gamepad (standard mapping) flight bindings (H owns right stick, D-pad, Start, Back). */
export const GAMEPAD_MAP = {
  axes: { roll: 0, pitch: 1 },
  buttons: { gear: 0, flapsDown: 1, flapsUp: 2, brakes: 3, rudderLeft: 4, rudderRight: 5, throttleDown: 6, throttleUp: 7 },
};
