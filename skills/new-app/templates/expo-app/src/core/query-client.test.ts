import { ApiError } from './api/api-error';
import { createQueryClient } from './query-client';

const problem = (status: number) => new ApiError({ type: 'about:blank', title: 't', status });

describe('createQueryClient', () => {
  const retry = createQueryClient().getDefaultOptions().queries?.retry as (
    count: number,
    error: unknown,
  ) => boolean;

  it.each([
    [0, true],
    [429, true],
    [503, true],
    [404, false],
    [422, false],
  ])('retries status %p: %p', (status, expected) => {
    expect(retry(0, problem(status))).toBe(expected);
  });

  it('stops after three attempts', () => {
    expect(retry(3, problem(503))).toBe(false);
  });

  it('never retries writes', () => {
    expect(createQueryClient().getDefaultOptions().mutations?.retry).toBe(false);
  });
});
