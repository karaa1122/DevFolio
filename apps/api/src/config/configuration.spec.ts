import configuration from './configuration';

describe('configuration', () => {
  const original = process.env.GOOGLE_CLIENT_ID;
  afterEach(() => {
    if (original === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = original;
  });

  it.each([
    ['CHANGE_ME', false],
    ['', false],
    ['123-abc.apps.googleusercontent.com', true],
  ])('with the Google client id "%s", Google sign-in is on: %s', (id, enabled) => {
    process.env.GOOGLE_CLIENT_ID = id;
    expect(configuration().google.enabled).toBe(enabled);
  });
});
