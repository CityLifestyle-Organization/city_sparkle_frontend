import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';

import {
  MdDashboard,
  MdClose,
  MdKeyboardArrowDown,
} from 'react-icons/md';

import { FaUsers, FaUserFriends, FaEnvelopeOpenText, FaGem, FaCalendarAlt, FaTags } from 'react-icons/fa';

import '../assets/CSS/Sidebar.css';
// City Sparkle logo (same place the City Lifestyle logo sits in the original panel).
import sparkleLogo from '../assets/images/logo/sparkle-logo.png';

const menuItems = [
  {
    label: 'Dashboard',
    icon: <MdDashboard />,
    path: '/dashboard',
  },
  {
    label: 'Events',
    icon: <FaCalendarAlt />,
    path: '/events',
  },
  {
    label: 'Sparkle Inquiry',
    icon: <FaGem />,
    path: '/inquiries',
  },
  {
    label: 'Contact Book',
    icon: <FaUserFriends />,
    path: '/contact-book',
  },
  {
    label: 'Company Category',
    icon: <FaTags />,
    path: '/company-categories',
  },
  {
    label: 'Invitation Cards',
    icon: <FaEnvelopeOpenText />,
    submenu: [
      // WhatsApp invitation cards (name only).
      { label: 'Invitation Cards', path: '/invite-cards' },
      // Same card + a unique QR under it (scanned at the gate).
      { label: 'Invitation QR Cards', path: '/invite-qr-cards' },
      // Guest card link design (guest adds own photo + name).
      { label: 'Guest Card', path: '/guest-card-design' },
    ],
  },
  {
    label: 'User Management',
    icon: <FaUsers />,
    submenu: [
      { label: 'Users', path: '/user' },
      { label: 'Roles', path: '/role' },
      { label: 'Admins', path: '/admin' },
    ],
  },
];

export default function Sidebar() {
  const location = useLocation();

  // Current user/role/permissions — prefer the live profile (from
  // getProfile()), fall back to the user cached at login (available
  // immediately on refresh, before getProfile() resolves).
  //
  // IMPORTANT: role/permissions are resolved field-by-field, not by
  // picking `profile` OR `authUser` wholesale. `/auth/profile` serves
  // Admin and Checker/User from two different backend models — if that
  // response ever omits or differently-shapes `role`/`permissions` for
  // one of them, an all-or-nothing `profile || authUser` would silently
  // lose a value that `authUser` (set correctly at login) still has,
  // e.g. right after getProfile() resolves. Falling back per-field means
  // a gap in one response can't blank out a value the other already has.
  const profile = useSelector((state) => state.auth.profile);
  const authUser = useSelector((state) => state.auth.user);
  const role = profile?.role ?? authUser?.role;

  // Everything in this panel is for Admin accounts. A Checker/User account
  // (created in User Management) has no menu here - it only gets Profile.
  const visibleMenuItems = role === 'admin' ? menuItems : [];

  const [isOpen, setIsOpen] = useState(false);
  // Label of the submenu that contains the current page (if any).
  const activeSubmenuLabel =
    visibleMenuItems.find((item) =>
      item.submenu?.some((sub) => location.pathname === sub.path)
    )?.label || null;

  // Starts open for the current page's menu, but it is plain user-controlled
  // state afterwards - so clicking the menu again closes it, even while one
  // of its pages is open.
  const [expandedMenu, setExpandedMenu] = useState(activeSubmenuLabel);

  // Opening a page from another menu (or via a link) opens its parent menu.
  useEffect(() => {
    if (activeSubmenuLabel) setExpandedMenu(activeSubmenuLabel);
  }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const closeSidebar = () => setIsOpen(false);

  const toggleSubmenu = (label) => {
    setExpandedMenu((prev) => (prev === label ? null : label));
  };

  // Toggle sidebar from header button
  useEffect(() => {
    const handleToggle = () => setIsOpen((prev) => !prev);

    window.addEventListener('toggle-sidebar', handleToggle);

    return () => {
      window.removeEventListener('toggle-sidebar', handleToggle);
    };
  }, []);

  // Close on ESC
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeSidebar();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Prevent body scroll when sidebar open
  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';

    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  return (
    <>
      {/* Overlay */}
      <div
        className={`overlay ${isOpen ? 'visible' : ''}`}
        onClick={closeSidebar}
      />

      {/* Sidebar */}
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        {/* Header */}
        <div className='sidebarHeader'>
          <div className='logoWrap'>
            <img
              src={sparkleLogo}
              alt='City Sparkle'
              className='logoIcon'
            />
            <div className='logoText'>
              <span className='logoShubh'>City</span>
              <span className='logoHindi'>Sparkle</span>
            </div>
          </div>

          <button
            type='button'
            className='closeButton'
            onClick={closeSidebar}
            aria-label='Close sidebar'
          >
            <MdClose />
          </button>
        </div>

        {/* Navigation */}
        <nav className='nav'>
          {visibleMenuItems.map((item) => {
            // =========================
            // SUBMENU ITEM
            // =========================
            if (item.submenu) {
              // Open / closed is controlled only by expandedMenu (set on
              // click, and to the current page's menu on navigation).
              const isExpanded = expandedMenu === item.label;

              return (
                <div key={item.label}>
                  <button
                    type='button'
                    className='navItem'
                    onClick={() => toggleSubmenu(item.label)}
                  >
                    <span className='icon'>{item.icon}</span>
                    <span className='label'>{item.label}</span>

                    <span
                      className={`chevron ${
                        isExpanded ? 'rotated' : ''
                      }`}
                    >
                      <MdKeyboardArrowDown />
                    </span>
                  </button>

                  {/* Submenu */}
                  <div
                    className={`submenuWrapper ${
                      isExpanded ? 'expanded' : ''
                    }`}
                  >
                    <div className='submenuInner'>
                      <div className='submenu'>
                        {item.submenu.map((subItem) => (
                          <NavLink
                            key={subItem.label}
                            to={subItem.path}
                            className={({ isActive }) =>
                              `submenuItem ${isActive ? 'active' : ''}`
                            }
                            onClick={closeSidebar}
                          >
                            <span className='submenuDash'>-</span>
                            <span>{subItem.label}</span>
                          </NavLink>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            // =========================
            // NORMAL MENU ITEM
            // =========================
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `navItem ${isActive ? 'active' : ''}`
                }
                onClick={closeSidebar}
              >
                <span className='icon'>{item.icon}</span>
                <span className='label'>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </aside>
    </>
  );
}