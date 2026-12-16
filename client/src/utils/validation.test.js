import { validateApplication, fieldErrorsFrom } from './validation';

const ok = { company: 'Acme', role: 'Intern' };

describe('validateApplication', () => {
  it('accepts a minimal valid form', () => {
    expect(validateApplication(ok)).toEqual({});
  });

  it('requires company and role, ignoring whitespace', () => {
    expect(validateApplication({ company: '  ', role: '' })).toMatchObject({
      company: 'Company is required',
      role: 'Role is required',
    });
  });

  it('only allows http(s) job links', () => {
    expect(validateApplication({ ...ok, jobUrl: 'example.com' }).jobUrl).toBeDefined();
    expect(validateApplication({ ...ok, jobUrl: 'javascript:alert(1)' }).jobUrl).toBeDefined();
    expect(validateApplication({ ...ok, jobUrl: 'https://example.com/job' }).jobUrl).toBeUndefined();
  });

  it('rejects an applied date in the future and a follow-up before applying', () => {
    expect(validateApplication({ ...ok, appliedOn: '2999-01-01' }).appliedOn).toBeDefined();
    expect(validateApplication({ ...ok, appliedOn: '2026-01-10', followUpOn: '2026-01-05' }).followUpOn).toBeDefined();
    expect(validateApplication({ ...ok, appliedOn: '2026-01-10', followUpOn: '2026-01-10' })).toEqual({});
  });
});

describe('fieldErrorsFrom', () => {
  it('maps API details to the first message per field', () => {
    expect(fieldErrorsFrom([
      { field: 'company', message: 'a' },
      { field: 'company', message: 'b' },
      { field: null, message: 'form-level' },
    ])).toEqual({ company: 'a' });
  });
});
