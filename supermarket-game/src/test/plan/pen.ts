/** Draws in metres on a sheet of pixels. Seen from above: x to the right, the street at the bottom. */
import { palette } from '../../data/index';
import type { Ink } from '../../data/types';
import type { Point, Rect } from '../../shared/grid';

export interface Style {
  fill?: Ink;
  line?: Ink;
  /** Pixels. */
  width?: number;
  /** Pixels of line and gap. */
  dash?: [number, number];
  /** 0 to 1, for fill and line. */
  alpha?: number;
}

export interface TextStyle {
  /** Pixels. */
  size?: number;
  ink?: Ink;
  bold?: boolean;
  /** Where the point is in the text; the middle unless given. */
  align?: 'left' | 'center' | 'right';
  /** A strip of this ink behind the text, which then is dark or light to suit it. */
  on?: Ink;
  /** Reads from the bottom up. */
  upright?: boolean;
}

export interface Pen {
  /** Pixels per metre. */
  readonly scale: number;
  rect(area: Rect, style: Style): void;
  /** Open for a line, closed if it has a fill. */
  path(points: readonly Point[], style: Style): void;
  circle(middle: Point, radius: number, style: Style): void;
  /** A part of a circle around `heading`, as wide as `angle` (radians). */
  sector(middle: Point, radius: number, heading: number, angle: number, style: Style): void;
  text(text: string, at: Point, style?: TextStyle): void;
  /** Draws with a pen that leaves no trace outside this area. */
  within(area: Rect, drawing: () => void): void;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A pen for this area, as large as fits into the box, in its middle. */
export function createPen(sheet: CanvasRenderingContext2D, area: Rect, box: Box): Pen {
  const width = area.x[1] - area.x[0];
  const depth = area.z[1] - area.z[0];
  const scale = Math.min(box.w / width, box.h / depth);
  const left = box.x + (box.w - width * scale) / 2 - area.x[0] * scale;
  const top = box.y + (box.h - depth * scale) / 2 - area.z[0] * scale;

  function draw(style: Style, trace: () => void): void {
    sheet.beginPath();
    trace();
    sheet.globalAlpha = style.alpha ?? 1;
    if (style.fill) {
      sheet.fillStyle = palette[style.fill];
      sheet.fill();
    }
    if (style.line) {
      sheet.strokeStyle = palette[style.line];
      sheet.lineWidth = style.width ?? 1;
      sheet.setLineDash(style.dash ?? []);
      sheet.stroke();
    }
    sheet.globalAlpha = 1;
  }

  return {
    scale,
    rect({ x, z }, style) {
      draw(style, () => sheet.rect(left + x[0] * scale, top + z[0] * scale, (x[1] - x[0]) * scale, (z[1] - z[0]) * scale));
    },
    path(points, style) {
      draw(style, () => {
        for (const { x, z } of points) sheet.lineTo(left + x * scale, top + z * scale);
        if (style.fill) sheet.closePath();
      });
    },
    circle({ x, z }, radius, style) {
      draw(style, () => sheet.arc(left + x * scale, top + z * scale, radius * scale, 0, 2 * Math.PI));
    },
    sector({ x, z }, radius, heading, angle, style) {
      // Heading 0 points down the sheet and grows counter-clockwise; the sheet counts clockwise from the right.
      const middle = Math.PI / 2 - heading;
      draw(style, () => {
        sheet.moveTo(left + x * scale, top + z * scale);
        sheet.arc(left + x * scale, top + z * scale, radius * scale, middle - angle / 2, middle + angle / 2);
        sheet.closePath();
      });
    },
    text(text, { x, z }, style = {}) {
      writeText(sheet, text, left + x * scale, top + z * scale, style);
    },
    within({ x, z }, drawing) {
      sheet.save();
      sheet.beginPath();
      sheet.rect(left + x[0] * scale, top + z[0] * scale, (x[1] - x[0]) * scale, (z[1] - z[0]) * scale);
      sheet.clip();
      drawing();
      sheet.restore();
    },
  };
}

/** Dark or light letters, whichever can be read on this ink. */
function readableOn(ink: Ink): Ink {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((i) => Number.parseInt(palette[ink].slice(i, i + 2), 16));
  return 0.3 * red + 0.59 * green + 0.11 * blue > 120 ? 'ink' : 'milk';
}

/** The same in pixels, for titles and lists beside the plan. Returns the width. */
export function writeText(sheet: CanvasRenderingContext2D, text: string, x: number, y: number, style: TextStyle = {}): number {
  const { size = 11, bold = false, align = 'center', on, ink = on ? readableOn(on) : 'ink', upright = false } = style;
  sheet.save();
  sheet.translate(x, y);
  if (upright) sheet.rotate(-Math.PI / 2);
  sheet.font = `${bold ? 700 : 400} ${size}px "Helvetica Neue", Arial, sans-serif`;
  sheet.textAlign = align;
  sheet.textBaseline = 'middle';
  const width = sheet.measureText(text).width;
  if (on) {
    const before = { left: 0, center: width / 2, right: width }[align];
    sheet.fillStyle = palette[on];
    sheet.fillRect(-before - 3, -size * 0.7, width + 6, size * 1.4);
  }
  sheet.fillStyle = palette[ink];
  sheet.fillText(text, 0, size * 0.05);
  sheet.restore();
  return width;
}
