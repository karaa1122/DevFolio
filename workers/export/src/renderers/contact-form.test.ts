import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ContactSection } from '@devfolio/renderer';
import { PortfolioSchema, type ContactSection as Contact } from '@devfolio/shared';

const id = '00000000-0000-4000-8000-000000000000';
const render = (data: object) => {
  const { sections, theme } = PortfolioSchema.parse({
    id, userId: id, slug: 'ada', layout: {}, sections: [{ id: 'contact', type: 'contact', data }],
  });
  return renderToStaticMarkup(createElement(ContactSection, { section: sections[0] as Contact, theme }));
};

test('the contact form writes to the owner', () => {
  const html = render({ email: 'ada@example.com', showContactForm: true });
  assert.match(html, /<form[^>]*action="mailto:ada@example\.com"/);
  // A mailto form turns its fields into the headers of the same name.
  assert.match(html, /name="subject"/);
  assert.match(html, /name="body"/);
});

test('without an address there is no form to lose a message in', () => {
  assert.doesNotMatch(render({ showContactForm: true }), /<form/);
});
