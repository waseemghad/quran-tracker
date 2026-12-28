import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../logic/settings';
import { noRecords } from '../../logic/testHelpers';
import { PortionEditor } from './PortionEditor';

function nameField(name: string): string {
  const portion = { id: 'one', name, selection: { juzs: [], surahs: [36], parts: [] }, updatedAt: '2026-03-01T08:00:00.000Z' };
  const facts = { ...noRecords(), customPortions: [portion] };
  const data = { facts, settings: defaultSettings(), dailyAnswers: [] };
  const screen = renderToStaticMarkup(createElement(PortionEditor, { portionId: 'one', today: '2026-03-12', data, onClose: () => {} }));
  return screen.match(/<input type="text"[^>]*>/)![0];
}

describe('the name of a custom portion', () => {
  it('can be typed up to 100 characters', () => {
    expect(nameField('Yasin')).toMatch(/maxlength="100"/i);
  });

  it('is shown whole when it was saved longer, not cut off', () => {
    const name = 'x'.repeat(250);
    expect(nameField(name)).toContain(`value="${name}"`);
  });
});
