import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  ChefHat,
  LayoutDashboard,
  Pencil,
  Plus,
  Tag,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { Coupon, MenuItem, Topping } from '@shared/types';
import { CATEGORIES, ROLES, type CategoryId, type Role } from '@shared/constants';
import { cn } from '@/lib/cn';
import { api, errorMessage } from '@/lib/api';
import {
  queryKeys,
  queryClient,
  useAdminAttention,
  useAdminCoupons,
  useAdminMenu,
  useAdminOrders,
  useAdminStats,
  useAdminToppings,
  useAdminUsers,
  useMe,
} from '@/lib/query';
import { toast } from '@/store/toast';
import { compactRupees, dateTime, relativeTime, rupees, statusLabel } from '@/lib/format';
import { Badge, Button, Field, Input, Select, Switch, Textarea } from '@/components/ui/primitives';
import { EmptyState, ErrorState, InlineError, PageLoader } from '@/components/ui/feedback';
import { Modal } from '@/components/ui/Modal';

/** Development-only credential hint: production staff passwords live in the environment. */
const SIGN_IN_HINT = import.meta.env.DEV
  ? 'Sign in with the admin demo account (admin@slicecraft.dev / Admin1234).'
  : 'Sign in with an admin account. Staff credentials are managed in the deployment environment.';

const TABS = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'menu', label: 'Menu', icon: ChefHat },
  { id: 'stock', label: 'Stock', icon: Boxes },
  { id: 'coupons', label: 'Coupons', icon: Tag },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'orders', label: 'Orders', icon: LayoutDashboard },
  { id: 'payments', label: 'Payments', icon: AlertTriangle },
] as const;

type TabId = (typeof TABS)[number]['id'];

const CHART_COLORS = ['#E04E28', '#F5A623', '#3F7A4A', '#8C5A2B', '#B4462F'];

export default function Admin() {
  const { data: me } = useMe();
  const user = me?.user ?? null;
  const isAdmin = user?.role === 'ADMIN';
  const [tab, setTab] = useState<TabId>('overview');
  const [range, setRange] = useState('7d');

  if (!user) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<LayoutDashboard className="mx-auto h-9 w-9 text-muted" />}
          title="Admin access only"
          description={SIGN_IN_HINT}
          action={
            <Link to="/login?next=/admin">
              <Button>Sign in</Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<LayoutDashboard className="mx-auto h-9 w-9 text-muted" />}
          title="You need the admin role"
          description={`Signed in as ${user.role.toLowerCase()}. Ask an admin to grant this account the ADMIN role.`}
          action={
            <Link to="/menu">
              <Button size="sm">Back to the menu</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container-page py-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">Admin studio</p>
          <h1 className="text-3xl font-extrabold">SliceCraft control room</h1>
          <p className="mt-1 text-sm text-muted">Menu, stock, coupons, users and sales — everything the server enforces.</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={range} onChange={(event) => setRange(event.target.value)} className="w-28">
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </Select>
        </div>
      </header>

      <nav className="mb-5 flex flex-wrap gap-1.5">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setTab(entry.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition',
              tab === entry.id ? 'border-brand/40 bg-brand/15 text-brand' : 'border-line text-muted hover:text-ink',
            )}
          >
            <entry.icon className="h-3.5 w-3.5" />
            {entry.label}
          </button>
        ))}
      </nav>

      {tab === 'overview' ? <Overview range={range} /> : null}
      {tab === 'menu' ? <MenuManager /> : null}
      {tab === 'stock' ? <StockManager /> : null}
      {tab === 'coupons' ? <CouponManager /> : null}
      {tab === 'users' ? <UserManager /> : null}
      {tab === 'orders' ? <OrderTable /> : null}
      {tab === 'payments' ? <PaymentAttention /> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ overview */

function Overview({ range }: { range: string }) {
  const { data, isLoading, isError, error, refetch } = useAdminStats(range, true);
  if (isLoading) return <PageLoader label="Crunching the numbers…" />;
  if (isError || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  const { stats, reviews, stockLedger } = data;

  const cards = [
    { label: 'Revenue', value: rupees(stats.revenue), hint: `${stats.orders} orders`, icon: TrendingUp },
    { label: 'Average order', value: rupees(stats.averageOrderValue), hint: 'incl. GST', icon: BarChart3 },
    { label: 'Cancelled', value: String(stats.cancelled), hint: 'before preparation', icon: AlertTriangle },
    { label: 'New users', value: String(stats.newUsers), hint: `in ${stats.range}`, icon: Users },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="card p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">{card.label}</p>
              <card.icon className="h-4 w-4 text-brand" />
            </div>
            <p className="mt-2 text-2xl font-extrabold">{card.value}</p>
            <p className="text-[11px] text-muted">{card.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="card p-4">
          <h2 className="mb-3 text-sm font-bold">Revenue by day</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.revenueByDay} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E04E28" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#E04E28" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--line))" strokeOpacity={0.4} />
                <XAxis dataKey="day" tick={{ fontSize: 10 }} stroke="rgb(var(--muted))" tickFormatter={(value: string) => value.slice(5)} />
                <YAxis tick={{ fontSize: 10 }} stroke="rgb(var(--muted))" tickFormatter={(value: number) => compactRupees(value)} />
                <Tooltip
                  contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }}
                  formatter={(value: number) => [rupees(value), 'Revenue']}
                />
                <Area type="monotone" dataKey="revenue" stroke="#E04E28" strokeWidth={2} fill="url(#revenueFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {!stats.revenueByDay.length ? <p className="text-center text-xs text-muted">No sales in this window yet.</p> : null}
        </div>

        <div className="card p-4">
          <h2 className="mb-3 text-sm font-bold">Top sellers</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.topItems} layout="vertical" margin={{ top: 4, right: 12, left: 6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--line))" strokeOpacity={0.4} horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10 }} stroke="rgb(var(--muted))" />
                <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 9 }} stroke="rgb(var(--muted))" />
                <Tooltip
                  contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }}
                  formatter={(value: number, name: string) => [name === 'quantity' ? `${value} sold` : rupees(value), name]}
                />
                <Bar dataKey="quantity" radius={[0, 6, 6, 0]}>
                  {stats.topItems.map((entry, index) => (
                    <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-4">
          <h2 className="mb-3 text-sm font-bold">Status mix</h2>
          <ul className="space-y-2 text-xs">
            {stats.statusBreakdown.map((entry) => (
              <li key={entry.status} className="flex items-center justify-between gap-2">
                <span className="text-muted">{statusLabel(entry.status)}</span>
                <span className="flex items-center gap-2">
                  <span className="h-1.5 w-24 overflow-hidden rounded-full bg-line">
                    <span
                      className="block h-full rounded-full gradient-brand"
                      style={{ width: `${Math.min(100, (entry.count / Math.max(1, stats.orders)) * 100)}%` }}
                    />
                  </span>
                  <span className="w-6 text-right font-semibold">{entry.count}</span>
                </span>
              </li>
            ))}
            {!stats.statusBreakdown.length ? <li className="text-muted">No orders in range.</li> : null}
          </ul>
        </div>

        <div className="card p-4">
          <h2 className="mb-3 text-sm font-bold">Latest reviews</h2>
          <ul className="space-y-2 text-xs">
            {reviews.slice(0, 4).map((review) => (
              <li key={review.orderId} className="rounded-xl border border-line/60 p-2">
                <p className="font-semibold">
                  {review.stars}/5 · {review.customerName}
                </p>
                <p className="text-muted">{review.comment ?? 'No comment'}</p>
              </li>
            ))}
            {!reviews.length ? <li className="text-muted">No ratings yet.</li> : null}
          </ul>
        </div>

        <div className="card p-4">
          <h2 className="mb-3 text-sm font-bold">Stock ledger</h2>
          <ul className="space-y-1.5 text-[11px]">
            {stockLedger.slice(0, 8).map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-2">
                <span className="truncate text-muted">{entry.reason}</span>
                <span className={cn('font-semibold', entry.delta < 0 ? 'text-danger' : 'text-basil')}>
                  {entry.delta > 0 ? '+' : ''}
                  {entry.delta}
                </span>
              </li>
            ))}
            {!stockLedger.length ? <li className="text-muted">No stock movements.</li> : null}
          </ul>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------- menu */

const EMPTY_MENU = {
  name: '',
  description: '',
  category: 'pizza' as CategoryId,
  basePrice: 299,
  veg: true,
  spicy: 0,
  stock: 40,
  calories: 800,
  tags: '',
  available: true,
};

function MenuManager() {
  const { data, isLoading, isError, error, refetch } = useAdminMenu();
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY_MENU);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const openEdit = (item: MenuItem) => {
    setEditing(item);
    setForm({
      name: item.name,
      description: item.description,
      category: item.category,
      basePrice: item.basePrice,
      veg: item.veg,
      spicy: item.spicy,
      stock: item.stock,
      calories: item.calories,
      tags: item.tags.join(', '),
      available: item.available,
    });
    setFormError(null);
  };

  const save = async () => {
    setBusy(true);
    setFormError(null);
    const body = {
      name: form.name,
      description: form.description,
      category: form.category,
      basePrice: Number(form.basePrice),
      veg: form.veg,
      spicy: Number(form.spicy),
      stock: Number(form.stock),
      calories: Number(form.calories),
      tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
      available: form.available,
    };
    try {
      if (editing) {
        await api(`/admin/menu/${editing.id}`, { method: 'PATCH', body });
        toast.success('Menu item updated', form.name);
      } else {
        await api('/admin/menu', { method: 'POST', body });
        toast.success('Menu item created', form.name);
      }
      setEditing(null);
      setCreating(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.adminMenu });
      queryClient.invalidateQueries({ queryKey: ['menu'] });
    } catch (caught) {
      setFormError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const toggleAvailability = async (item: MenuItem) => {
    try {
      await api(`/admin/menu/${item.id}`, { method: 'PATCH', body: { available: !item.available } });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminMenu });
      queryClient.invalidateQueries({ queryKey: ['menu'] });
      toast.info(item.available ? `${item.name} hidden` : `${item.name} back on the menu`);
    } catch (caught) {
      toast.error('Could not update', errorMessage(caught));
    }
  };

  const remove = async (item: MenuItem) => {
    if (!window.confirm(`Delete ${item.name}? Past orders keep their snapshot.`)) return;
    try {
      await api(`/admin/menu/${item.id}`, { method: 'DELETE' });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminMenu });
      queryClient.invalidateQueries({ queryKey: ['menu'] });
      toast.success('Item deleted', item.name);
    } catch (caught) {
      toast.error('Could not delete', errorMessage(caught));
    }
  };

  if (isLoading) return <PageLoader label="Loading the menu…" />;
  if (isError || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const open = creating || Boolean(editing);

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line/70 p-4">
        <h2 className="text-sm font-bold">{data.items.length} menu items</h2>
        <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={() => { setCreating(true); setForm(EMPTY_MENU); setFormError(null); }}>
          Add item
        </Button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-line/60 text-[11px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-2">Item</th>
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2">Price</th>
              <th className="px-3 py-2">Stock</th>
              <th className="px-3 py-2">Live</th>
              <th className="px-4 py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item) => (
              <tr key={item.id} className="border-b border-line/40">
                <td className="px-4 py-2">
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-[11px] text-muted">{item.slug}</p>
                </td>
                <td className="px-3 py-2 text-xs capitalize text-muted">{item.category}</td>
                <td className="px-3 py-2 font-semibold">{rupees(item.basePrice)}</td>
                <td className="px-3 py-2 text-xs">{item.stock}</td>
                <td className="px-3 py-2">
                  <Switch checked={item.available} onChange={() => toggleAvailability(item)} label={`Toggle ${item.name}`} />
                </td>
                <td className="px-4 py-2">
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openEdit(item)} leftIcon={<Pencil className="h-3.5 w-3.5" />}>
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" className="text-danger hover:bg-danger/10" onClick={() => remove(item)} leftIcon={<Trash2 className="h-3.5 w-3.5" />}>
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={open}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        title={editing ? `Edit ${editing.name}` : 'New menu item'}
        description="Prices are integers in INR. Stock drives availability on the storefront."
      >
        <div className="space-y-3">
          <Field label="Name">
            <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </Field>
          <Field label="Description">
            <Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category">
              <Select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as CategoryId })}>
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Base price (₹)">
              <Input type="number" value={form.basePrice} onChange={(event) => setForm({ ...form, basePrice: Number(event.target.value) })} />
            </Field>
            <Field label="Stock">
              <Input type="number" value={form.stock} onChange={(event) => setForm({ ...form, stock: Number(event.target.value) })} />
            </Field>
            <Field label="Calories">
              <Input type="number" value={form.calories} onChange={(event) => setForm({ ...form, calories: Number(event.target.value) })} />
            </Field>
            <Field label="Spice level (0-3)">
              <Input type="number" min={0} max={3} value={form.spicy} onChange={(event) => setForm({ ...form, spicy: Number(event.target.value) })} />
            </Field>
            <Field label="Tags (comma separated)">
              <Input value={form.tags} onChange={(event) => setForm({ ...form, tags: event.target.value })} placeholder="bestseller, spicy" />
            </Field>
          </div>
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-xs font-semibold">
              <Switch checked={form.veg} onChange={(next) => setForm({ ...form, veg: next })} label="Vegetarian" /> Vegetarian
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <Switch checked={form.available} onChange={(next) => setForm({ ...form, available: next })} label="Available" /> Available
            </label>
          </div>
          {formError ? <InlineError>{formError}</InlineError> : null}
          <div className="flex gap-2">
            <Button loading={busy} onClick={save}>
              {editing ? 'Save changes' : 'Create item'}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setCreating(false);
                setEditing(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* --------------------------------------------------------------------- stock */

function StockManager() {
  const toppings = useAdminToppings();
  const menu = useAdminMenu();
  const [busy, setBusy] = useState<string | null>(null);

  const adjust = async (payload: { toppingId?: string; menuItemId?: string }, delta: number) => {
    const key = payload.toppingId ?? payload.menuItemId ?? '';
    setBusy(key);
    try {
      await api('/admin/stock', { method: 'POST', body: { ...payload, delta, reason: 'admin adjustment' } });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminToppings });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminMenu });
      queryClient.invalidateQueries({ queryKey: ['menu'] });
    } catch (error) {
      toast.error('Could not adjust stock', errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  if (toppings.isLoading || menu.isLoading) return <PageLoader label="Counting stock…" />;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="card overflow-hidden">
        <h2 className="border-b border-line/70 p-4 text-sm font-bold">Toppings ({toppings.data?.items.length ?? 0})</h2>
        <ul className="divide-y divide-line/50">
          {(toppings.data?.items ?? []).map((topping: Topping) => (
            <li key={topping.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
              <div>
                <p className="text-sm font-semibold">{topping.name}</p>
                <p className="text-[11px] capitalize text-muted">{topping.type} · {rupees(topping.price)}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <Badge tone={topping.stock > 20 ? 'basil' : topping.stock > 0 ? 'accent' : 'danger'}>{topping.stock} left</Badge>
                <Button size="sm" variant="secondary" disabled={busy === topping.id} onClick={() => adjust({ toppingId: topping.id }, -10)}>
                  −10
                </Button>
                <Button size="sm" variant="secondary" disabled={busy === topping.id} onClick={() => adjust({ toppingId: topping.id }, 10)}>
                  +10
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="card overflow-hidden">
        <h2 className="border-b border-line/70 p-4 text-sm font-bold">Menu stock ({menu.data?.items.length ?? 0})</h2>
        <ul className="max-h-[520px] divide-y divide-line/50 overflow-y-auto">
          {(menu.data?.items ?? []).map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{item.name}</p>
                <p className="text-[11px] capitalize text-muted">{item.category} · {rupees(item.basePrice)}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <Badge tone={item.stock > 10 ? 'basil' : item.stock > 0 ? 'accent' : 'danger'}>{item.stock}</Badge>
                <Button size="sm" variant="secondary" disabled={busy === item.id} onClick={() => adjust({ menuItemId: item.id }, 5)}>
                  +5
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- coupons */

function CouponManager() {
  const { data, isLoading } = useAdminCoupons();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ code: '', description: '', type: 'PERCENT' as Coupon['type'], value: 20, minSubtotal: 399, maxDiscount: 150, active: true });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const create = async () => {
    setBusy(true);
    setFormError(null);
    try {
      await api('/admin/coupons', {
        method: 'POST',
        body: { ...form, code: form.code.toUpperCase(), maxDiscount: form.maxDiscount || null, expiresAt: null },
      });
      toast.success('Coupon created', form.code.toUpperCase());
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.adminCoupons });
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (coupon: Coupon & { usedCount: number }) => {
    try {
      await api(`/admin/coupons/${coupon.code}`, { method: 'PATCH', body: { active: !coupon.active } });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminCoupons });
      toast.info(coupon.active ? `${coupon.code} paused` : `${coupon.code} activated`);
    } catch (error) {
      toast.error('Could not update coupon', errorMessage(error));
    }
  };

  if (isLoading) return <PageLoader label="Loading coupons…" />;

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line/70 p-4">
        <h2 className="text-sm font-bold">{(data?.items ?? []).length} coupons</h2>
        <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={() => setOpen(true)}>
          New coupon
        </Button>
      </div>
      <ul className="divide-y divide-line/50">
        {(data?.items ?? []).map((coupon) => (
          <li
            key={coupon.code}
            data-testid={`coupon-${coupon.code}`}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
          >
            <div>
              <p className="flex items-center gap-2 text-sm font-bold">
                {coupon.code}
                <Badge tone={coupon.active ? 'basil' : 'neutral'}>{coupon.active ? 'active' : 'paused'}</Badge>
              </p>
              <p className="text-[11px] text-muted">
                {coupon.type === 'PERCENT' ? `${coupon.value}% off` : `₹${coupon.value} off`} · min {rupees(coupon.minSubtotal)}
                {coupon.maxDiscount ? ` · cap ${rupees(coupon.maxDiscount)}` : ''} · used {coupon.usedCount}
                {coupon.usageLimit ? `/${coupon.usageLimit}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={coupon.active} onChange={() => toggle(coupon)} label={`Toggle ${coupon.code}`} />
            </div>
          </li>
        ))}
      </ul>

      <Modal open={open} onClose={() => setOpen(false)} title="Create a coupon">
        <div className="space-y-3">
          <Field label="Code">
            <Input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} placeholder="SLICE25" />
          </Field>
          <Field label="Description">
            <Input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="25% off above ₹499" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Type">
              <Select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as Coupon['type'] })}>
                <option value="PERCENT">Percent</option>
                <option value="FLAT">Flat ₹</option>
              </Select>
            </Field>
            <Field label="Value">
              <Input type="number" value={form.value} onChange={(event) => setForm({ ...form, value: Number(event.target.value) })} />
            </Field>
            <Field label="Min subtotal (₹)">
              <Input type="number" value={form.minSubtotal} onChange={(event) => setForm({ ...form, minSubtotal: Number(event.target.value) })} />
            </Field>
            <Field label="Max discount (₹)">
              <Input type="number" value={form.maxDiscount} onChange={(event) => setForm({ ...form, maxDiscount: Number(event.target.value) })} />
            </Field>
          </div>
          {formError ? <InlineError>{formError}</InlineError> : null}
          <div className="flex gap-2">
            <Button loading={busy} onClick={create}>
              Create coupon
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* --------------------------------------------------------------------- users */

function UserManager() {
  const { data, isLoading } = useAdminUsers();
  const [busy, setBusy] = useState<string | null>(null);

  const changeRole = async (id: string, role: Role) => {
    setBusy(id);
    try {
      await api(`/admin/users/${id}/role`, { method: 'PATCH', body: { role } });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminUsers });
      toast.success('Role updated', role.toLowerCase());
    } catch (error) {
      toast.error('Could not change the role', errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  if (isLoading) return <PageLoader label="Loading accounts…" />;

  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[680px] text-left text-sm">
        <thead className="border-b border-line/60 text-[11px] uppercase tracking-wider text-muted">
          <tr>
            <th className="px-4 py-2">Account</th>
            <th className="px-3 py-2">Points</th>
            <th className="px-3 py-2">Joined</th>
            <th className="px-4 py-2">Role</th>
          </tr>
        </thead>
        <tbody>
          {(data?.items ?? []).map((account) => (
            <tr key={account.id} className="border-b border-line/40">
              <td className="px-4 py-2">
                <p className="font-semibold">{account.name}</p>
                <p className="text-[11px] text-muted">{account.email}</p>
              </td>
              <td className="px-3 py-2 text-xs">{account.loyaltyPoints}</td>
              <td className="px-3 py-2 text-xs text-muted">{relativeTime(account.createdAt)}</td>
              <td className="px-4 py-2">
                <Select value={account.role} disabled={busy === account.id} onChange={(event) => changeRole(account.id, event.target.value as Role)} className="h-9 py-0 text-xs">
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </Select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* -------------------------------------------------------------------- orders */

function OrderTable() {
  const { data, isLoading } = useAdminOrders();
  const [search, setSearch] = useState('');
  const rows = useMemo(() => {
    const items = data?.items ?? [];
    if (!search) return items;
    const needle = search.toLowerCase();
    return items.filter((order) => order.code.toLowerCase().includes(needle) || order.customer?.email.toLowerCase().includes(needle));
  }, [data, search]);

  if (isLoading) return <PageLoader label="Loading all orders…" />;

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 p-4">
        <h2 className="text-sm font-bold">{rows.length} orders</h2>
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search code or email" className="w-56" />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line/60 text-[11px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-2">Order</th>
              <th className="px-3 py-2">Customer</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Payment</th>
              <th className="px-3 py-2">Total</th>
              <th className="px-4 py-2">Placed</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 60).map((order) => (
              <tr key={order.id} className="border-b border-line/40">
                <td className="px-4 py-2">
                  <Link to={`/orders/${order.id}/confirmation`} className="font-semibold hover:text-brand">
                    {order.code}
                  </Link>
                </td>
                <td className="px-3 py-2 text-xs text-muted">{order.customer?.email ?? order.address?.name ?? '—'}</td>
                <td className="px-3 py-2">
                  <Badge tone={order.status === 'CANCELLED' ? 'danger' : order.status === 'DELIVERED' ? 'basil' : 'brand'}>
                    {statusLabel(order.status)}
                  </Badge>
                </td>
                <td className="px-3 py-2 text-xs text-muted">
                  {order.paymentMethod} · {order.paymentStatus.replaceAll('_', ' ').toLowerCase()}
                </td>
                <td className="px-3 py-2 font-semibold">{rupees(order.total)}</td>
                <td className="px-4 py-2 text-xs text-muted">{dateTime(order.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ payments */

function PaymentAttention() {
  const { data, isLoading } = useAdminAttention();

  if (isLoading) return <PageLoader label="Reconciling payments…" />;
  const items = data?.items ?? [];

  return (
    <div className="card overflow-hidden">
      <div className="border-b border-line/70 p-4">
        <h2 className="text-sm font-bold">Payments needing attention</h2>
        <p className="text-[11px] text-muted">
          Duplicate captures and refunds in flight. The order itself is never duplicated — only the extra payment is
          flagged here.
        </p>
      </div>
      {items.length === 0 ? (
        <div className="p-6">
          <EmptyState title="All clear" description="No duplicate payments or pending refunds." className="py-8" />
        </div>
      ) : (
        <ul className="divide-y divide-line/50">
          {items.map((entry) => (
            <li key={entry.orderId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-sm font-bold">{entry.code}</p>
                <p className="text-[11px] text-muted">
                  {rupees(entry.total)} · {entry.paymentStatus.replaceAll('_', ' ').toLowerCase()}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {entry.refundNeeded ? <Badge tone="accent">refund in flight</Badge> : null}
                {entry.duplicatePayments.map((payment) => (
                  <Badge key={payment.providerPaymentId} tone="danger">
                    duplicate {payment.providerPaymentId.slice(0, 14)}… {rupees(payment.amount / 100)}
                  </Badge>
                ))}
                <Link to={`/orders/${entry.orderId}/confirmation`}>
                  <Button size="sm" variant="outline">
                    Open
                  </Button>
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
