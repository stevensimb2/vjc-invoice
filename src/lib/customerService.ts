import type { CustomerRecord, DatabaseConnectionStatus } from '../types/document';
import {
  deleteLocalCustomer,
  listLocalCustomers,
  putLocalCustomer,
} from './localBucketDb';
import { isMissingSchemaError, isSupabaseConfigured, supabase } from './supabase';

interface CustomerRow {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
  created_at: string;
}

export interface CreateCustomerInput {
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  notes?: string;
}

function mapCustomerRow(row: CustomerRow): CustomerRecord {
  return {
    id: row.id,
    name: row.name,
    address: row.address ?? '',
    phone: row.phone ?? '',
    email: row.email ?? '',
    notes: row.notes ?? '',
    createdAt: row.created_at,
    storageProvider: 'supabase',
  };
}

/** Lists all customers from Supabase (falling back cleanly to IndexedDB if migration hasn't run). */
export async function listCustomers(): Promise<{
  customers: CustomerRecord[];
  dbStatus: DatabaseConnectionStatus;
}> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .order('name', { ascending: true });

    if (!error && data) {
      return {
        customers: (data as CustomerRow[]).map(mapCustomerRow),
        dbStatus: 'connected',
      };
    }

    if (isMissingSchemaError(error)) {
      return {
        customers: await listLocalCustomers(),
        dbStatus: 'migration_required',
      };
    }

    throw new Error(`Gagal memuat customer: ${error?.message ?? 'Kesalahan tidak diketahui'}`);
  }

  return {
    customers: await listLocalCustomers(),
    dbStatus: 'local',
  };
}

/** Creates a new customer or returns the existing case-insensitive match. */
export async function createCustomer(input: CreateCustomerInput): Promise<{
  customer: CustomerRecord;
  dbStatus: DatabaseConnectionStatus;
}> {
  const cleanName = input.name.trim();
  if (!cleanName) {
    throw new Error('Nama customer wajib diisi.');
  }

  const { customers, dbStatus } = await listCustomers();
  const existing = customers.find(
    (c) => c.name.trim().toLowerCase() === cleanName.toLowerCase(),
  );
  if (existing) {
    return { customer: existing, dbStatus };
  }

  if (dbStatus === 'connected' && supabase) {
    const { data, error } = await supabase
      .from('customers')
      .insert({
        name: cleanName,
        address: (input.address ?? '').trim(),
        phone: (input.phone ?? '').trim(),
        email: (input.email ?? '').trim(),
        notes: (input.notes ?? '').trim(),
      })
      .select('*')
      .single();

    if (!error && data) {
      return {
        customer: mapCustomerRow(data as CustomerRow),
        dbStatus: 'connected',
      };
    }

    // Handle race condition on unique normalized_name index
    if (error?.code === '23505') {
      const { data: dup } = await supabase
        .from('customers')
        .select('*')
        .ilike('name', cleanName)
        .maybeSingle();
      if (dup) {
        return {
          customer: mapCustomerRow(dup as CustomerRow),
          dbStatus: 'connected',
        };
      }
    }

    if (!isMissingSchemaError(error)) {
      throw new Error(`Gagal menambah customer: ${error?.message ?? 'Kesalahan tidak diketahui'}`);
    }
  }

  const localCustomer: CustomerRecord = {
    id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    address: (input.address ?? '').trim(),
    phone: (input.phone ?? '').trim(),
    email: (input.email ?? '').trim(),
    notes: (input.notes ?? '').trim(),
    createdAt: new Date().toISOString(),
    storageProvider: 'local',
  };

  await putLocalCustomer(localCustomer);
  return {
    customer: localCustomer,
    dbStatus: isSupabaseConfigured ? 'migration_required' : 'local',
  };
}

/** Ensures a customer name used in a document exists in the directory and returns its record. */
export async function ensureCustomerExists(name: string): Promise<CustomerRecord | null> {
  const cleanName = name.trim();
  if (!cleanName) return null;
  const { customer } = await createCustomer({ name: cleanName });
  return customer;
}

/** Deletes a customer record from Supabase or IndexedDB. */
export async function deleteCustomer(customer: CustomerRecord): Promise<void> {
  if (customer.storageProvider === 'supabase' && supabase) {
    const { error } = await supabase.from('customers').delete().eq('id', customer.id);
    if (error) {
      throw new Error(`Gagal menghapus customer: ${error.message}`);
    }
    return;
  }

  await deleteLocalCustomer(customer.id);
}
