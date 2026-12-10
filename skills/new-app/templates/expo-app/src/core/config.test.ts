import { loadConfig } from './config';

describe('loadConfig', () => {
  it('returns the API URL without trailing slashes', () => {
    expect(loadConfig({ EXPO_PUBLIC_API_URL: 'https://api.example.com/' }, false)).toEqual({
      apiUrl: 'https://api.example.com',
    });
  });

  it.each([
    [undefined, /not set/],
    ['  ', /not set/],
    ['not a url', /not a valid URL/],
    ['ftp://files.example.com', /http or https/],
  ])('rejects %p', (value, message) => {
    expect(() => loadConfig({ EXPO_PUBLIC_API_URL: value }, true)).toThrow(message);
  });

  it('allows http only in development', () => {
    expect(loadConfig({ EXPO_PUBLIC_API_URL: 'http://localhost:8080' }, true).apiUrl).toBe(
      'http://localhost:8080',
    );
    expect(() => loadConfig({ EXPO_PUBLIC_API_URL: 'http://localhost:8080' }, false)).toThrow(
      /https in release builds/,
    );
  });
});
