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
      setCreateError('Nama customer wajib diisi.');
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
      setCreateError(err instanceof Error ? err.message : 'Gagal menyimpan customer.');
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Building2 className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400 dark:text-slate-500" />
        <input
          type="text"
          value={customerName}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder="Pilih atau ketik nama customer..."
          className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-16 pl-9 text-sm text-slate-900 outline-none transition focus:border-[#1d1478] focus:ring-2 focus:ring-[#1d1478]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-400/20"
        />
        <div className="absolute right-1.5 flex items-center gap-0.5">
          {customerName && (
            <button
              type="button"
              onClick={() => {
                onSelect({ id: null, name: '' });
                setIsOpen(true);
              }}
              title="Kosongkan customer"
              className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIsOpen((prev) => !prev);
              setShowAddForm(false);
            }}
            title="Daftar customer"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="absolute z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
          {!showAddForm ? (
            <>
              <div className="max-h-56 overflow-y-auto p-1.5">
                {filteredCustomers.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
                    Tidak ada customer yang cocok.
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
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition ${
                          selected
                            ? 'bg-indigo-50 text-[#1d1478] dark:bg-indigo-950/70 dark:text-indigo-200'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="min-w-0 flex-1 pr-2">
                          <div className="truncate font-semibold">{c.name}</div>
                          {(c.phone || c.address) && (
                            <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {[c.phone, c.address].filter(Boolean).join(' • ')}
                            </div>
                          )}
                        </div>
                        {selected && (
                          <Check className="h-4 w-4 shrink-0 text-[#1d1478] dark:text-indigo-400" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              <div className="border-t border-slate-100 bg-slate-50 p-1.5 dark:border-slate-800 dark:bg-slate-950/60">
                <button
                  type="button"
                  onClick={() => openNewCustomerInline(!hasExactMatch ? customerName : '')}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#1d1478] transition hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
                >
                  <UserPlus className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {!hasExactMatch && customerName.trim()
                      ? `Tambah customer baru "${customerName.trim()}"`
                      : 'Tambah customer baru'}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-2.5 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Tambah Customer Baru
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {createError && (
                <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                  {createError}
                </p>
              )}

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Nama Customer *
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: PT. Nusantara Jaya"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1d1478] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    No. Telepon
                  </label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="Opsional"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1d1478] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    Alamat
                  </label>
                  <input
                    type="text"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="Opsional"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1d1478] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveNewCustomer}
                  disabled={isCreating}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#1d1478] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#170f61] disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  {isCreating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  <span>Simpan Customer</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
