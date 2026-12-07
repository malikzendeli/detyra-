/** How a user signs in. Now only email + password. Written by the sign-in library (src/auth.js). */
export const Account = {
  name: 'Account',
  table: 'accounts',
  fields: {
    id: 'integer, primary key',
    user_id: 'User',
    provider_id: "text, 'credential' = email + password",
    account_id: 'text, unique per provider',
    password: 'text? (scrypt hash, never the password)',
    access_token: 'text? (not used)',
    refresh_token: 'text? (not used)',
    id_token: 'text? (not used)',
    access_token_expires_at: 'datetime? (not used)',
    refresh_token_expires_at: 'datetime? (not used)',
    scope: 'text? (not used)',
    created_at: 'datetime',
    updated_at: 'datetime',
  },
  belongsTo: { user: 'User' },
}
