import { Link } from 'react-router-dom';
import { FREE_DELIVERY_THRESHOLD } from '@shared/constants';
import { Bike, Clock, Instagram, Mail, MapPin, Phone, Twitter } from 'lucide-react';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line/70 bg-surface/50">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-muted">
            Slow-fermented dough, stone-baked pies and half-and-half builds. Order, track live and earn slices with every
            order.
          </p>
          <div className="mt-5 flex gap-2">
            <a href="https://instagram.com" target="_blank" rel="noreferrer" aria-label="Instagram" className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:border-brand/40 hover:text-brand">
              <Instagram className="h-4 w-4" />
            </a>
            <a href="https://twitter.com" target="_blank" rel="noreferrer" aria-label="Twitter" className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:border-brand/40 hover:text-brand">
              <Twitter className="h-4 w-4" />
            </a>
            <a href="mailto:hello@slicecraft.dev" aria-label="Email" className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:border-brand/40 hover:text-brand">
              <Mail className="h-4 w-4" />
            </a>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">Explore</h3>
          <ul className="mt-4 space-y-2 text-sm">
            {[
              { to: '/menu', label: 'Full menu' },
              { to: '/build', label: 'Build your own' },
              { to: '/orders', label: 'Order history' },
              { to: '/favorites', label: 'Favourites' },
            ].map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="text-muted transition hover:text-brand">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">Outlets</h3>
          <ul className="mt-4 space-y-3 text-sm text-muted">
            <li className="flex gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <span>12th Main, Indiranagar, Bengaluru 560038</span>
            </li>
            <li className="flex gap-2">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <span>+91 80 4567 8900</span>
            </li>
            <li className="flex gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <span>11:00 AM – 11:00 PM, all days</span>
            </li>
            <li className="flex gap-2">
              <Bike className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <span>Free delivery over ₹{FREE_DELIVERY_THRESHOLD}</span>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">Staff</h3>
          <ul className="mt-4 space-y-2 text-sm">
            {[
              { to: '/kitchen', label: 'Kitchen board' },
              { to: '/rider', label: 'Rider queue' },
              { to: '/admin', label: 'Admin studio' },
            ].map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="text-muted transition hover:text-brand">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-2xl border border-line/70 bg-raised/60 px-3 py-2 text-[11px] leading-relaxed text-muted">
            Demo build. Payments run in Razorpay test mode or the built-in simulator — no real money is charged.
          </p>
        </div>
      </div>

      <div className="border-t border-line/60 py-5">
        <div className="container-page flex flex-col items-center justify-between gap-2 text-xs text-muted sm:flex-row">
          <p>© {new Date().getFullYear()} SliceCraft. Built with React, Express & Postgres.</p>
          <p>Made for demo purposes · Prices in INR · GST included</p>
        </div>
      </div>
    </footer>
  );
}
