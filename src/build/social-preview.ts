import { readFileSync } from 'node:fs';
import { createCanvas, GlobalFonts, loadImage, type Image } from '@napi-rs/canvas';
import { socialPreview } from '../config/site.ts';
import { site } from '../data/site.ts';
import { fitTitle } from './social-preview-title.ts';

const { width, height } = socialPreview;
const inset = 108;
const titleWidth = width - 2 * inset;
const subsets = ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'];
const fontStack = subsets.map((subset) => `"Social Inter ${subset}"`).join(', ');

export function loadPreviewArtwork(source: string | Buffer) {
  for (const subset of subsets) {
    const path = import.meta.resolve(`@fontsource/inter/files/inter-${subset}-600-normal.woff`);
    const font = readFileSync(new URL(path));
    if (!GlobalFonts.register(font, 'Social Inter ' + subset)) {
      throw new Error('Could not load the social preview font: ' + subset);
    }
  }
  return loadImage(source);
}

export function renderSocialPreview(background: Image, title: string, label: string) {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.drawImage(background, 0, 0);
  ctx.font = `600 43px ${fontStack}`;
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ededed';
  ctx.fillText(site.name, inset, 92);
  ctx.fillStyle = '#a3a3a3';
  ctx.textAlign = 'right';
  ctx.fillText(label, width - inset, 92);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = '-2px';
  ctx.fillStyle = '#ededed';
  const { lines, size } = fitTitle(title, titleWidth, (fontSize) => {
    ctx.font = `600 ${fontSize}px ${fontStack}`;
    return (text) => ctx.measureText(text).width;
  });
  const lineHeight = size * 1.08;
  const firstLine = 345 - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => ctx.fillText(line, inset, firstLine + index * lineHeight));

  return canvas;
}
