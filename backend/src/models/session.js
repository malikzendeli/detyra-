/** One signed-in browser. Written by the sign-in library (src/auth.js); signing out deletes it. */
export const Session = {
  name: 'Session',
  table: 'sessions',
  fields: {
    id: 'integer, primary key',
    user_id: 'User',
    token: 'text, unique',
    expires_at: 'datetime',
    ip_address: 'text?',
    user_agent: 'text?',
    created_at: 'datetime',
    updated_at: 'datetime',
  },
  belongsTo: { user: 'User' },
}
