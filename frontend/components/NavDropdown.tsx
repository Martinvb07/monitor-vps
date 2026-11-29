'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FiChevronDown } from 'react-icons/fi';
import type { NavGroup } from '@/lib/nav';

type Props = {
  group: NavGroup;
  badge?: number;
};

export default function NavDropdown({ group, badge }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  const isActive = group.items.some((i) => pathname === i.href);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function handleKey(e: KeyboardEvent) { if (e.key === 'Escape') setOpen(false); }
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  return (
    <div className="nav-dropdown" ref={ref}>
      <button
        type="button"
        className={`nav-link nav-dropdown-btn ${isActive ? 'is-active' : ''} ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <group.icon />
        {group.label}
        {badge != null && badge > 0 && (
          <span className="nav-badge">{badge > 9 ? '9+' : badge}</span>
        )}
        <FiChevronDown className={`nav-dropdown-arrow ${open ? 'is-open' : ''}`} />
      </button>

      {open && (
        <div className="nav-dropdown-list">
          {group.items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-dropdown-item ${pathname === item.href ? 'is-active' : ''}`}
              onClick={() => setOpen(false)}
            >
              <span className="nav-dropdown-ico"><item.icon /></span>
              <span className="nav-dropdown-txt">
                <strong>{item.label}</strong>
                <small>{item.desc}</small>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
