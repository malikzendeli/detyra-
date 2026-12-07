/** Someone who logs in: customer, shop owner, shop staff or the Tezga admin. The password hash is in Account. */
export const User = {
  name: 'User',
  table: 'users',
  fields: {
    id: 'integer, primary key',
    email: 'text, unique (case-insensitive)',
    email_verified: 'boolean',
    full_name: 'text',
    phone: 'text?',
    image: 'text? (required by the sign-in library, not used)',
    is_tezga_admin: 'boolean',
    created_at: 'datetime',
    updated_at: 'datetime?',
  },
  hasMany: {
    sessions: 'Session.user_id',
    accounts: 'Account.user_id',
    memberships: 'ShopMember.user_id',
    orders: 'Order.customer_id',
    paymentsRecorded: 'Payment.recorded_by',
  },
}
