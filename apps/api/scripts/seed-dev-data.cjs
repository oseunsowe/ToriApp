const path = require('path');
const crypto = require('crypto');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const DEMO_USER_ID = '11111111-1111-4111-8111-111111111111';
const ADA_USER_ID = '22222222-2222-4222-8222-222222222222';
const MUSA_USER_ID = '33333333-3333-4333-8333-333333333333';
const CHIOMA_USER_ID = '44444444-4444-4444-8444-444444444444';
const TUNDE_USER_ID = '55555555-5555-4555-8555-555555555555';
const ZAINAB_USER_ID = '66666666-6666-4666-8666-666666666666';
const EMEKA_USER_ID = '77777777-7777-4777-8777-777777777777';
const BISI_USER_ID = '88888888-8888-4888-8888-888888888888';

const CONV_DEMO_ADA_ID = 'aa111111-1111-4111-8111-111111111111';
const CONV_DEMO_MUSA_ID = 'bb222222-2222-4222-8222-222222222222';
const CONV_GROUP_ID = 'cc333333-3333-4333-8333-333333333333';
const CONV_AJO_ID = 'dd444444-4444-4444-8444-444444444444';
const AJO_GROUP_ID = 'ee555555-5555-4555-8555-555555555555';

const SEED_USERS = [
  {
    id: DEMO_USER_ID,
    phone: '+2348095577705',
    username: 'demo_user',
    displayName: 'Demo User',
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
    bio: 'Testing Toriapp end-to-end.',
    language: 'en',
    publicKey: '021111111111111111111111111111111111111111111111111111111111111111',
  },
  {
    id: ADA_USER_ID,
    phone: '+2348012345678',
    username: 'ada_lagos',
    displayName: 'Ada Nwosu',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
    bio: 'Abuja market runs and gist.',
    language: 'en',
    publicKey: '022222222222222222222222222222222222222222222222222222222222222222',
  },
  {
    id: MUSA_USER_ID,
    phone: '+2348023456789',
    username: 'musa_codes',
    displayName: 'Musa Ibrahim',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    bio: 'Building fintech for Naija.',
    language: 'en',
    publicKey: '023333333333333333333333333333333333333333333333333333333333333333',
  },
  {
    id: CHIOMA_USER_ID,
    phone: '+2348034567890',
    username: 'chioma_style',
    displayName: 'Chioma Eze',
    avatarUrl: 'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=400&q=80',
    bio: 'Fashion and family first.',
    language: 'ig',
    publicKey: '024444444444444444444444444444444444444444444444444444444444444444',
  },
  {
    id: TUNDE_USER_ID,
    phone: '+2348045678901',
    username: 'tunde_ops',
    displayName: 'Tunde Adebayo',
    avatarUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80',
    bio: 'Ops and logistics lead.',
    language: 'yo',
    publicKey: '025555555555555555555555555555555555555555555555555555555555555555',
  },
  {
    id: ZAINAB_USER_ID,
    phone: '+2348056789012',
    username: 'zainab_pm',
    displayName: 'Zainab Bello',
    avatarUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=400&q=80',
    bio: 'Product manager.',
    language: 'ha',
    publicKey: '026666666666666666666666666666666666666666666666666666666666666666',
  },
  {
    id: EMEKA_USER_ID,
    phone: '+2348067890123',
    username: 'emeka_fit',
    displayName: 'Emeka Obi',
    avatarUrl: 'https://images.unsplash.com/photo-1504593811423-6dd665756598?auto=format&fit=crop&w=400&q=80',
    bio: 'Fitness and football.',
    language: 'en',
    publicKey: '027777777777777777777777777777777777777777777777777777777777777777',
  },
  {
    id: BISI_USER_ID,
    phone: '+2348078901234',
    username: 'bisi_design',
    displayName: 'Bisi Alao',
    avatarUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
    bio: 'Design systems and brand.',
    language: 'yo',
    publicKey: '028888888888888888888888888888888888888888888888888888888888888888',
  },
];

function toSha256(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function maskPhone(phone) {
  return phone.replace(/(\+234\d{3})\d{3}(\d{4})/, '$1***$2');
}

function minutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60_000);
}

function getDatabaseConfig() {
  const databaseUrl = process.env.DATABASE_URL || 'mysql://root:@localhost:3306/toriapp_dev';
  const parsed = new URL(databaseUrl);
  const databaseName = parsed.pathname.replace(/^\//, '');
  if (!databaseName) {
    throw new Error(`DATABASE_URL is missing database name: ${databaseUrl}`);
  }

  return {
    host: parsed.hostname,
    port: Number(parsed.port || '3306'),
    user: decodeURIComponent(parsed.username || 'root'),
    password: decodeURIComponent(parsed.password || ''),
    database: databaseName,
  };
}

async function insertMany(connection, tableName, columns, rows) {
  if (!rows.length) return;

  const columnSql = columns.map((column) => `\`${column}\``).join(', ');
  const rowSql = rows.map(() => `(${columns.map(() => '?').join(', ')})`).join(', ');
  const values = rows.flatMap((row) => columns.map((column) => row[column]));
  const sql = `INSERT INTO \`${tableName}\` (${columnSql}) VALUES ${rowSql}`;

  await connection.execute(sql, values);
}

async function clearTables(connection) {
  const deleteOrder = [
    'message_reactions',
    'messages',
    'conversation_members',
    'ajo_contributions',
    'ajo_groups',
    'status_posts',
    'transactions',
    'wallets',
    'user_sessions',
    'blocked_users',
    'data_download_requests',
    'data_deletion_requests',
    'conversations',
    'users',
  ];

  for (const table of deleteOrder) {
    await connection.query(`DELETE FROM \`${table}\``);
  }
}

async function seed(connection) {
  const usersRows = SEED_USERS.map((seedUser) => ({
    id: seedUser.id,
    phone_hash: toSha256(seedUser.phone),
    phone_masked: maskPhone(seedUser.phone),
    username: seedUser.username,
    display_name: seedUser.displayName,
    avatar_url: seedUser.avatarUrl,
    bio: seedUser.bio,
    language: seedUser.language,
    public_key: seedUser.publicKey,
    is_active: 1,
  }));

  await insertMany(
    connection,
    'users',
    ['id', 'phone_hash', 'phone_masked', 'username', 'display_name', 'avatar_url', 'bio', 'language', 'public_key', 'is_active'],
    usersRows
  );

  await insertMany(connection, 'wallets', ['id', 'user_id', 'balance_kobo', 'virtual_account_bank', 'virtual_account_number'], [
    {
      id: 'w1111111-1111-4111-8111-111111111111',
      user_id: DEMO_USER_ID,
      balance_kobo: 8_000_000,
      virtual_account_bank: 'Wema Bank',
      virtual_account_number: '1234567890',
    },
    {
      id: 'w2222222-2222-4222-8222-222222222222',
      user_id: ADA_USER_ID,
      balance_kobo: 2_950_000,
      virtual_account_bank: 'Kuda',
      virtual_account_number: '2234567891',
    },
    { id: 'w3333333-3333-4333-8333-333333333333', user_id: MUSA_USER_ID, balance_kobo: 4_300_000, virtual_account_bank: null, virtual_account_number: null },
    { id: 'w4444444-4444-4444-8444-444444444444', user_id: CHIOMA_USER_ID, balance_kobo: 9_150_000, virtual_account_bank: null, virtual_account_number: null },
    { id: 'w5555555-5555-4555-8555-555555555555', user_id: TUNDE_USER_ID, balance_kobo: 3_150_000, virtual_account_bank: null, virtual_account_number: null },
    { id: 'w6666666-6666-4666-8666-666666666666', user_id: ZAINAB_USER_ID, balance_kobo: 5_500_000, virtual_account_bank: null, virtual_account_number: null },
    { id: 'w7777777-7777-4777-8777-777777777777', user_id: EMEKA_USER_ID, balance_kobo: 2_200_000, virtual_account_bank: null, virtual_account_number: null },
    { id: 'w8888888-8888-4888-8888-888888888888', user_id: BISI_USER_ID, balance_kobo: 4_750_000, virtual_account_bank: null, virtual_account_number: null },
  ]);

  await insertMany(connection, 'conversations', ['id', 'type', 'name', 'avatar_url', 'description', 'created_by', 'member_count', 'last_message_at'], [
    { id: CONV_DEMO_ADA_ID, type: 'direct', name: null, avatar_url: null, description: null, created_by: DEMO_USER_ID, member_count: 2, last_message_at: minutesAgo(6) },
    { id: CONV_DEMO_MUSA_ID, type: 'direct', name: null, avatar_url: null, description: null, created_by: DEMO_USER_ID, member_count: 2, last_message_at: minutesAgo(28) },
    { id: CONV_GROUP_ID, type: 'group', name: 'Abuja Padis', avatar_url: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=500&q=80', description: 'Daily updates, gist, and hangout plans.', created_by: DEMO_USER_ID, member_count: 5, last_message_at: minutesAgo(15) },
    { id: CONV_AJO_ID, type: 'ajo', name: 'Kubwa Market Group Piggy', avatar_url: 'https://images.unsplash.com/photo-1556742393-d75f468bfcb0?auto=format&fit=crop&w=500&q=80', description: 'Monthly contribution circle.', created_by: CHIOMA_USER_ID, member_count: 4, last_message_at: minutesAgo(40) },
  ]);

  await insertMany(connection, 'conversation_members', ['conversation_id', 'user_id', 'role'], [
    { conversation_id: CONV_DEMO_ADA_ID, user_id: DEMO_USER_ID, role: 'member' },
    { conversation_id: CONV_DEMO_ADA_ID, user_id: ADA_USER_ID, role: 'member' },
    { conversation_id: CONV_DEMO_MUSA_ID, user_id: DEMO_USER_ID, role: 'member' },
    { conversation_id: CONV_DEMO_MUSA_ID, user_id: MUSA_USER_ID, role: 'member' },
    { conversation_id: CONV_GROUP_ID, user_id: DEMO_USER_ID, role: 'super_admin' },
    { conversation_id: CONV_GROUP_ID, user_id: ADA_USER_ID, role: 'admin' },
    { conversation_id: CONV_GROUP_ID, user_id: MUSA_USER_ID, role: 'member' },
    { conversation_id: CONV_GROUP_ID, user_id: ZAINAB_USER_ID, role: 'member' },
    { conversation_id: CONV_GROUP_ID, user_id: EMEKA_USER_ID, role: 'member' },
    { conversation_id: CONV_AJO_ID, user_id: CHIOMA_USER_ID, role: 'admin' },
    { conversation_id: CONV_AJO_ID, user_id: DEMO_USER_ID, role: 'member' },
    { conversation_id: CONV_AJO_ID, user_id: TUNDE_USER_ID, role: 'member' },
    { conversation_id: CONV_AJO_ID, user_id: BISI_USER_ID, role: 'member' },
  ]);

  await insertMany(connection, 'messages', ['id', 'conversation_id', 'sender_id', 'type', 'ciphertext', 'created_at', 'updated_at'], [
    {
      id: 'm1111111-1111-4111-8111-111111111111',
      conversation_id: CONV_DEMO_ADA_ID,
      sender_id: ADA_USER_ID,
      type: 'system',
      ciphertext: 'Morning! We still dey go market by 9?',
      created_at: minutesAgo(14),
      updated_at: minutesAgo(14),
    },
    {
      id: 'm2222222-2222-4222-8222-222222222222',
      conversation_id: CONV_DEMO_ADA_ID,
      sender_id: DEMO_USER_ID,
      type: 'system',
      ciphertext: 'Yes, I don set. See you soon.',
      created_at: minutesAgo(6),
      updated_at: minutesAgo(6),
    },
    {
      id: 'm3333333-3333-4333-8333-333333333333',
      conversation_id: CONV_DEMO_MUSA_ID,
      sender_id: MUSA_USER_ID,
      type: 'system',
      ciphertext: 'I pushed the backend fix. Kindly test am.',
      created_at: minutesAgo(28),
      updated_at: minutesAgo(28),
    },
    {
      id: 'm4444444-4444-4444-8444-444444444444',
      conversation_id: CONV_GROUP_ID,
      sender_id: ZAINAB_USER_ID,
      type: 'system',
      ciphertext: 'Weekend meetup moved to Saturday 5PM.',
      created_at: minutesAgo(15),
      updated_at: minutesAgo(15),
    },
    {
      id: 'm5555555-5555-4555-8555-555555555555',
      conversation_id: CONV_AJO_ID,
      sender_id: CHIOMA_USER_ID,
      type: 'system',
      ciphertext: 'Group Piggy contribution for this round is due today.',
      created_at: minutesAgo(40),
      updated_at: minutesAgo(40),
    },
  ]);

  await insertMany(connection, 'transactions', [
    'id',
    'reference',
    'wallet_id',
    'type',
    'status',
    'amount_kobo',
    'balance_before_kobo',
    'balance_after_kobo',
    'description',
    'recipient_id',
    'conversation_id',
    'metadata',
    'created_at',
    'updated_at',
  ], [
    {
      id: 't1111111-1111-4111-8111-111111111111',
      reference: 'SEED-FUND-DEMO-001',
      wallet_id: 'w1111111-1111-4111-8111-111111111111',
      type: 'credit',
      status: 'success',
      amount_kobo: 8_500_000,
      balance_before_kobo: 0,
      balance_after_kobo: 8_500_000,
      description: 'Wallet funded via transfer',
      recipient_id: null,
      conversation_id: null,
      metadata: JSON.stringify({ source: 'seed' }),
      created_at: minutesAgo(240),
      updated_at: minutesAgo(240),
    },
    {
      id: 't2222222-2222-4222-8222-222222222222',
      reference: 'SEED-SEND-DEMO-ADA-001',
      wallet_id: 'w1111111-1111-4111-8111-111111111111',
      type: 'debit',
      status: 'success',
      amount_kobo: 500_000,
      balance_before_kobo: 8_500_000,
      balance_after_kobo: 8_000_000,
      description: 'Transfer to Ada Nwosu',
      recipient_id: ADA_USER_ID,
      conversation_id: CONV_DEMO_ADA_ID,
      metadata: JSON.stringify({ source: 'seed' }),
      created_at: minutesAgo(30),
      updated_at: minutesAgo(30),
    },
    {
      id: 't3333333-3333-4333-8333-333333333333',
      reference: 'SEED-FUND-ADA-001',
      wallet_id: 'w2222222-2222-4222-8222-222222222222',
      type: 'credit',
      status: 'success',
      amount_kobo: 2_450_000,
      balance_before_kobo: 0,
      balance_after_kobo: 2_450_000,
      description: 'Wallet funded via transfer',
      recipient_id: null,
      conversation_id: null,
      metadata: JSON.stringify({ source: 'seed' }),
      created_at: minutesAgo(220),
      updated_at: minutesAgo(220),
    },
    {
      id: 't4444444-4444-4444-8444-444444444444',
      reference: 'SEED-RECV-ADA-001',
      wallet_id: 'w2222222-2222-4222-8222-222222222222',
      type: 'credit',
      status: 'success',
      amount_kobo: 500_000,
      balance_before_kobo: 2_450_000,
      balance_after_kobo: 2_950_000,
      description: 'Payment from Demo User',
      recipient_id: DEMO_USER_ID,
      conversation_id: CONV_DEMO_ADA_ID,
      metadata: JSON.stringify({ source: 'seed' }),
      created_at: minutesAgo(30),
      updated_at: minutesAgo(30),
    },
    {
      id: 't5555555-5555-4555-8555-555555555555',
      reference: 'SEED-FUND-CHIOMA-001',
      wallet_id: 'w4444444-4444-4444-8444-444444444444',
      type: 'credit',
      status: 'success',
      amount_kobo: 9_500_000,
      balance_before_kobo: 0,
      balance_after_kobo: 9_500_000,
      description: 'Wallet funded via transfer',
      recipient_id: null,
      conversation_id: null,
      metadata: JSON.stringify({ source: 'seed' }),
      created_at: minutesAgo(200),
      updated_at: minutesAgo(200),
    },
    {
      id: 't6666666-6666-4666-8666-666666666666',
      reference: 'SEED-AJO-CHIOMA-R1',
      wallet_id: 'w4444444-4444-4444-8444-444444444444',
      type: 'debit',
      status: 'success',
      amount_kobo: 350_000,
      balance_before_kobo: 9_500_000,
      balance_after_kobo: 9_150_000,
      description: 'Group Piggy contribution — Kubwa Market Group Piggy Round 1',
      recipient_id: null,
      conversation_id: CONV_AJO_ID,
      metadata: JSON.stringify({ source: 'seed', ajoGroupId: AJO_GROUP_ID, round: 0 }),
      created_at: minutesAgo(70),
      updated_at: minutesAgo(70),
    },
  ]);

  await insertMany(connection, 'status_posts', [
    'id',
    'user_id',
    'type',
    'ciphertext',
    'bg_color',
    'visibility',
    'seen_by',
    'view_count',
    'expires_at',
    'created_at',
  ], [
    {
      id: 's1111111-1111-4111-8111-111111111111',
      user_id: ADA_USER_ID,
      type: 'text',
      ciphertext: 'Abuja weather sweet this morning ☀️',
      bg_color: '#1A1A1A',
      visibility: 'contacts',
      seen_by: JSON.stringify([]),
      view_count: 0,
      expires_at: new Date(Date.now() + 18 * 60 * 60 * 1000),
      created_at: minutesAgo(120),
    },
    {
      id: 's2222222-2222-4222-8222-222222222222',
      user_id: CHIOMA_USER_ID,
      type: 'text',
      ciphertext: 'New stock just landed. Who needs?',
      bg_color: '#0B4F3A',
      visibility: 'contacts',
      seen_by: JSON.stringify([]),
      view_count: 0,
      expires_at: new Date(Date.now() + 20 * 60 * 60 * 1000),
      created_at: minutesAgo(95),
    },
    {
      id: 's3333333-3333-4333-8333-333333333333',
      user_id: MUSA_USER_ID,
      type: 'text',
      ciphertext: 'Deployment done. Backend steady ✅',
      bg_color: '#1E293B',
      visibility: 'everyone',
      seen_by: JSON.stringify([]),
      view_count: 0,
      expires_at: new Date(Date.now() + 22 * 60 * 60 * 1000),
      created_at: minutesAgo(75),
    },
  ]);

  await connection.execute(
    "UPDATE `status_posts` SET `ciphertext`=?, `type`='image', `media_url`=?, `thumbnail_url`=? WHERE `id`=?",
    [
      'New stock just landed. Who needs?',
      'https://images.unsplash.com/photo-1556740749-887f6717d7e4?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1556740749-887f6717d7e4?auto=format&fit=crop&w=240&q=60',
      's2222222-2222-4222-8222-222222222222',
    ]
  );

  await connection.execute(
    "UPDATE `status_posts` SET `ciphertext`=?, `type`='image', `media_url`=?, `thumbnail_url`=? WHERE `id`=?",
    [
      'Deployment done. Backend steady.',
      'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=240&q=60',
      's3333333-3333-4333-8333-333333333333',
    ]
  );

  await insertMany(connection, 'status_posts', [
    'id',
    'user_id',
    'type',
    'ciphertext',
    'media_url',
    'thumbnail_url',
    'bg_color',
    'visibility',
    'seen_by',
    'view_count',
    'expires_at',
    'created_at',
  ], [
    {
      id: 's4444444-4444-4444-8444-444444444444',
      user_id: ZAINAB_USER_ID,
      type: 'text',
      ciphertext: 'Road to Gwarinpa is clear now. You fit move.',
      media_url: null,
      thumbnail_url: null,
      bg_color: '#273449',
      visibility: 'contacts',
      seen_by: JSON.stringify([]),
      view_count: 0,
      expires_at: new Date(Date.now() + 23 * 60 * 60 * 1000),
      created_at: minutesAgo(58),
    },
    {
      id: 's5555555-5555-4555-8555-555555555555',
      user_id: DEMO_USER_ID,
      type: 'image',
      ciphertext: 'Site inspection done. Ready for launch.',
      media_url: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=900&q=80',
      thumbnail_url: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=240&q=60',
      bg_color: '#1A1A1A',
      visibility: 'contacts',
      seen_by: JSON.stringify([]),
      view_count: 0,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
      created_at: minutesAgo(42),
    },
  ]);

  await insertMany(connection, 'ajo_groups', [
    'id',
    'conversation_id',
    'name',
    'contribution_amount_kobo',
    'cycle',
    'total_members',
    'rotation_order',
    'current_round',
    'status',
    'next_due_at',
    'created_by',
  ], [
    {
      id: AJO_GROUP_ID,
      conversation_id: CONV_AJO_ID,
      name: 'Kubwa Market Group Piggy',
      contribution_amount_kobo: 350_000,
      cycle: 'monthly',
      total_members: 4,
      rotation_order: JSON.stringify([CHIOMA_USER_ID, DEMO_USER_ID, TUNDE_USER_ID, BISI_USER_ID]),
      current_round: 0,
      status: 'active',
      next_due_at: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
      created_by: CHIOMA_USER_ID,
    },
  ]);

  await insertMany(connection, 'ajo_contributions', [
    'id',
    'ajo_group_id',
    'user_id',
    'round',
    'amount_kobo',
    'transaction_id',
    'paid_at',
  ], [
    {
      id: 'ac111111-1111-4111-8111-111111111111',
      ajo_group_id: AJO_GROUP_ID,
      user_id: CHIOMA_USER_ID,
      round: 0,
      amount_kobo: 350_000,
      transaction_id: 't6666666-6666-4666-8666-666666666666',
      paid_at: minutesAgo(70),
    },
  ]);
}

async function main() {
  const config = getDatabaseConfig();
  const connection = await mysql.createConnection(config);

  try {
    await connection.beginTransaction();
    await clearTables(connection);
    await seed(connection);
    await connection.commit();

    console.log('[db:seed] Mock data inserted.');
    console.log('[db:seed] Demo login phone: +2348095577705');
    console.log('[db:seed] Seeded contacts:');
    for (const seedUser of SEED_USERS) {
      console.log(`  - ${seedUser.displayName}: ${seedUser.phone}`);
    }
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[db:seed] Failed: ${message}`);
  process.exit(1);
});
