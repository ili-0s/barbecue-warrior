import { describe, expect, it } from 'vitest';
import { BODY_H, BODY_W, drawIngredient, type ArtPoint, type Pen } from './IngredientArt';
import { ROSTER } from '../data/roster';

class RecordingPen implements Pen {
  colour = 0;
  operations: { kind: string; points: ArtPoint[] }[] = [];

  fillStyle(colour: number) {
    this.colour = colour;
  }
  fillRect(x: number, y: number, width: number, height: number) {
    this.add('rect', [[x, y], [x + width, y + height]]);
  }
  fillRoundedRect(x: number, y: number, width: number, height: number) {
    this.add('rounded', [[x, y], [x + width, y + height]]);
  }
  fillCircle(x: number, y: number, radius: number) {
    this.add('circle', [[x - radius, y - radius], [x + radius, y + radius]]);
  }
  fillEllipse(x: number, y: number, width: number, height: number) {
    this.add('ellipse', [[x - width / 2, y - height / 2], [x + width / 2, y + height / 2]]);
  }
  fillTriangle(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) {
    this.add('triangle', [[x1, y1], [x2, y2], [x3, y3]]);
  }
  fillPoints(points: readonly ArtPoint[]) {
    this.add(`polygon-${points.length}`, points);
  }
  lineStyle() {}
  lineBetween(x1: number, y1: number, x2: number, y2: number) {
    this.add('line', [[x1, y1], [x2, y2]]);
  }
  private add(kind: string, points: readonly (readonly [number, number] | ArtPoint)[]) {
    this.operations.push({
      kind,
      points: points.map((point) => ('x' in point ? point : { x: point[0], y: point[1] })),
    });
  }
}

function geometry(id: string, scale = 1, ox = BODY_W / 2, oy = BODY_H) {
  const pen = new RecordingPen();
  drawIngredient(pen, id, ox, oy, scale);
  const points = pen.operations.flatMap((operation) => operation.points);
  const minX = Math.min(...points.map((point) => point.x));
  const maxX = Math.max(...points.map((point) => point.x));
  const minY = Math.min(...points.map((point) => point.y));
  const maxY = Math.max(...points.map((point) => point.y));
  return { pen, minX, maxX, minY, maxY, aspect: (maxX - minX) / (maxY - minY) };
}

describe('drawIngredient', () => {
  it('draws every roster ingredient inside the body and icon textures', () => {
    for (const { id } of ROSTER) {
      const body = geometry(id);
      expect(body.pen.operations.length, id).toBeGreaterThan(0);
      expect(body.minX, id).toBeGreaterThanOrEqual(0);
      expect(body.maxX, id).toBeLessThanOrEqual(BODY_W);
      expect(body.minY, id).toBeGreaterThanOrEqual(0);
      expect(body.maxY, id).toBeLessThanOrEqual(BODY_H);

      const icon = geometry(id, 0.4, 24, 44);
      expect(icon.minX, `${id} icon left`).toBeGreaterThanOrEqual(0);
      expect(icon.maxX, `${id} icon right`).toBeLessThanOrEqual(48);
      expect(icon.minY, `${id} icon top`).toBeGreaterThanOrEqual(0);
      expect(icon.maxY, `${id} icon bottom`).toBeLessThanOrEqual(48);
    }
  });

  it('gives each pair a distinct shape signature', () => {
    const signatures = ROSTER.map(({ id }) => {
      const result = geometry(id);
      const operations = result.pen.operations.map((operation) => operation.kind).join(',');
      return `${result.aspect.toFixed(2)}:${operations}`;
    });
    expect(new Set(signatures).size).toBe(ROSTER.length);
  });

  it('makes capsicum wider than the thinnest chilli silhouette', () => {
    const capsicum = geometry('capsicum');
    const chilli = geometry('green_chilli');
    const widths = ROSTER.map(({ id }) => geometry(id).maxX - geometry(id).minX);
    expect(capsicum.maxX - capsicum.minX).toBeGreaterThan(chilli.maxX - chilli.minX);
    expect(chilli.maxX - chilli.minX).toBe(Math.min(...widths));
    expect(chilli.aspect).toBeLessThan(0.4);
  });

  it('uses a generic safe shape for unknown ingredient ids', () => {
    const unknown = geometry('not-an-ingredient');
    expect(unknown.pen.operations.some((operation) => operation.kind === 'rounded')).toBe(true);
  });
});