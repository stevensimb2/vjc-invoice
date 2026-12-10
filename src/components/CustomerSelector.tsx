import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Check, ChevronDown, Loader2, Plus, UserPlus, X } from 'lucide-react';
import { createCustomer } from '../lib/customerService';
import type { CustomerRecord } from '../types/document';

interface CustomerSelectorProps {
  customers: CustomerRecord[];
  customerId?: string | null;
  customerName: string;
  onSelect: (selection: { id: string | null; name: string }) => void;
  onCustomerCreated: (customer: CustomerRecord) => void;
}

export function CustomerSelector({
  customers,
  customerId,
  customerName,
  onSelect,
  onCustomerCreated,
}: CustomerSelectorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setShowAddForm(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredCustomers = useMemo(() => {
    const q = customerName.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q),
    );
  }, [customers, customerName]);

  const hasExactMatch = useMemo(() => {
    const q = customerName.trim().toLowerCase();
    if (!q) return true;
    return customers.some((c) => c.name.trim().toLowerCase() === q);
  }, [customers, customerName]);

  function handleInputChange(value: string) {
    const matched = customers.find(
      (c) => c.name.trim().toLowerCase() === value.trim().toLowerCase(),
    );
    onSelect({ id: matched?.id ?? null, name: value });
    setIsOpen(true);
    setCreateError(null);
  }

  function handlePickCustomer(c: CustomerRecord) {
    onSelect({ id: c.id, name: c.name });
    setIsOpen(false);
    setShowAddForm(false);
  }

  function openNewCustomerInline(prefillName: string) {
    setNewName(prefillName.trim());
    setNewPhone('');
    setNewAddress('');
    setCreateError(null);
    setShowAddForm(true);
    setIsOpen(true);
  }

  async function handleSaveNewCustomer() {
    if (!newName.trim()) {
      setCreateError('Nama customer wajib diisi');
      return;
    }
    setIsCreating(true);
    setCreateError(null);
    try {
      const { customer } = await createCustomer({
        name: newName,
        phone: newPhone,
        address: newAddress,
      });
      onCustomerCreated(customer);
      onSelect({ id: customer.id, name: customer.name });
      setShowAddForm(false);
      setIsOpen(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Gagal menyimpan customer');
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Building2
          className="pointer-events-none absolute left-3 h-4 w-4 shrink-0 text-[var(--text-muted)]"
          strokeWidth={1.5}
        />
        <input
          type="text"
          value={customerName}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder="Pilih atau cari customer"
          className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] pr-16 pl-9 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
        />
        <div className="absolute right-1 flex items-center gap-1">
          {customerName && (
            <button
              type="button"
              onClick={() => {
                onSelect({ id: null, name: '' });
                setIsOpen(true);
              }}
              title="Kosongkan customer"
              aria-label="Kosongkan customer"
              className="ui-transition inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIsOpen((prev) => !prev);
              setShowAddForm(false);
            }}
            title="Daftar customer"
            aria-label="Buka daftar customer"
            className="ui-transition inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
          >
            <ChevronDown
              className={`ui-transition h-4 w-4 shrink-0 ${isOpen ? 'rotate-180' : ''}`}
              strokeWidth={1.5}
            />
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-[10px] border border-[var(--hairline-strong)] bg-[var(--surface-card)] shadow-[var(--shadow-float)]">
          {!showAddForm ? (
            <>
              <div className="max-h-48 overflow-y-auto p-1">
                {filteredCustomers.length === 0 ? (
                  <p className="px-3 py-2 text-[12px] text-[var(--text-muted)]">
                    Tidak ada customer yang cocok
                  </p>
                ) : (
                  filteredCustomers.map((c) => {
                    const selected =
                      customerId === c.id ||
                      c.name.trim().toLowerCase() === customerName.trim().toLowerCase();
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handlePickCustomer(c)}
                        className={`ui-transition flex w-full items-center justify-between rounded-[6px] px-3 py-2 text-left text-[13px] ${
                          selected
                            ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 pr-2">
                          <div className="truncate font-medium text-[var(--text-primary)]">
                            {c.name}
                          </div>
                          {(c.phone || c.address) && (
                            <div className="truncate text-[12px] text-[var(--text-muted)]">
                              {[c.phone, c.address].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </div>
                        {selected && (
                          <Check
                            className="h-4 w-4 shrink-0"
                            strokeWidth={1.5}
                            style={{ color: 'var(--accent)' }}
                          />
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              <div className="border-t border-[var(--hairline)] bg-[var(--surface-page)] p-1">
                <button
                  type="button"
                  onClick={() => openNewCustomerInline(!hasExactMatch ? customerName : '')}
                  className="ui-transition flex h-8 w-full items-center gap-2 rounded-[6px] px-3 text-left text-[12px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                >
                  <UserPlus className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>
                    {!hasExactMatch && customerName.trim()
                      ? `Tambah customer baru "${customerName.trim()}"`
                      : 'Tambah customer baru'}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-3 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-[var(--text-primary)]">
                  Tambah customer baru
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  aria-label="Tutup form customer baru"
                  className="ui-transition inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                </button>
              </div>

              {createError && (
                <p
                  className="rounded-[8px] border border-[var(--hairline)] px-3 py-2 text-[12px] text-[var(--text-primary)]"
                  style={{ backgroundColor: 'var(--semantic-negative-soft)' }}
                >
                  {createError}
                </p>
              )}

              <div>
                <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                  Nama customer
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: PT. Nusantara Jaya"
                  className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                    No. telepon
                  </label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="Opsional"
                    className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                    Alamat
                  </label>
                  <input
                    type="text"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="Opsional"
                    className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="ui-transition inline-flex h-8 items-center rounded-[8px] border border-[var(--hairline-strong)] bg-transparent px-3 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] active:scale-[0.98]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveNewCustomer}
                  disabled={isCreating}
                  className="ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] bg-[var(--btn-primary-bg)] px-3 text-[12px] font-medium text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98] disabled:opacity-60"
                >
                  {isCreating ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={1.5} />
                  ) : (
                    <Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  )}
                  <span>Simpan customer</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
