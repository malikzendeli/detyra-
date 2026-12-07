/** One-time codes of the sign-in library (email verification, password reset). Not used yet. */
export const Verification = {
  name: 'Verification',
  table: 'verifications',
  fields: {
    id: 'integer, primary key',
    identifier: 'text',
    value: 'text',
    expires_at: 'datetime',
    created_at: 'datetime',
    updated_at: 'datetime',
  },
}
