const { z } = require('zod');
const { STATUSES } = require('../models/Application');

// Dates arrive as strings: "2026-12-16" from a date input, or a full ISO
// timestamp. z.coerce.date() was used first, but it also accepted true and 0
// (both became 1 Jan 1970), so only ISO strings are allowed now.
// "" or null from an empty form field means "no date".
const optionalDate = z
  .union([
    z.literal(''),
    z.null(),
    z.iso.date({ message: 'Use the YYYY-MM-DD date format' }),
    z.iso.datetime({ offset: true, message: 'Use the YYYY-MM-DD date format' }),
  ])
  .optional()
  .transform((v) => {
    if (v === undefined) return undefined; // field not sent: leave it alone
    if (v === '' || v === null) return null; // cleared
    return new Date(v);
  });

// One day of slack: a date input holds the user's local date, which can be
// a day ahead of the server's UTC clock (e.g. just after midnight in India).
const notInFuture = (d) => !d || d.getTime() <= Date.now() + 24 * 60 * 60 * 1000;

const base = {
  company: z.string().trim().min(1, 'Company is required').max(100),
  role: z.string().trim().min(1, 'Role is required').max(100),
  location: z.string().trim().max(100).optional(),
  jobUrl: z
    .union([z.literal(''), z.url({ protocol: /^https?$/, message: 'Job URL must be a valid http(s) link' })])
    .optional(),
  status: z.enum(STATUSES).optional(),
  appliedOn: optionalDate.refine(notInFuture, 'Applied date cannot be in the future'),
  followUpOn: optionalDate,
  notes: z.string().trim().max(2000).optional(),
};

const followUpAfterApplied = (data) =>
  !data.appliedOn || !data.followUpOn || data.followUpOn >= data.appliedOn;
const followUpMsg = { message: 'Follow-up date must be on or after the applied date', path: ['followUpOn'] };

const createApplication = z.object(base).strict().refine(followUpAfterApplied, followUpMsg);

const updateApplication = z
  .object(base)
  .partial()
  .strict()
  .refine((d) => Object.keys(d).length > 0, 'Send at least one field to update')
  .refine(followUpAfterApplied, followUpMsg);

const changeStatus = z
  .object({
    status: z.enum(STATUSES),
    note: z.string().trim().max(300).optional(),
  })
  .strict();

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(STATUSES).optional(),
  sort: z.enum(['createdAt', '-createdAt', 'appliedOn', '-appliedOn', 'company', '-company', 'followUpOn', '-followUpOn']).default('-createdAt'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

module.exports = { createApplication, updateApplication, changeStatus, listQuery };
