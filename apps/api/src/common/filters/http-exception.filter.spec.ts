import { Logger, type ArgumentsHost } from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter';

function run(headersSent: boolean) {
  const response = { headersSent, status: jest.fn().mockReturnThis(), json: jest.fn() };
  const host = {
    switchToHttp: () => ({ getResponse: () => response, getRequest: () => ({ url: '/x' }) }),
  } as unknown as ArgumentsHost;
  new HttpExceptionFilter().catch(new Error('boom'), host);
  return response;
}

describe('HttpExceptionFilter', () => {
  beforeAll(() => jest.spyOn(Logger.prototype, 'error').mockImplementation());
  afterAll(() => jest.restoreAllMocks());

  it('does not write to a response that was already sent', () => {
    const response = run(true);
    expect(response.status).not.toHaveBeenCalled();
    expect(response.json).not.toHaveBeenCalled();
  });

  it('answers 500 for an unexpected error', () => {
    const response = run(false);
    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 500 }));
  });
});
