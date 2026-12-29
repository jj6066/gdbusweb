import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import AnimatedBackground from './AnimatedBackground.jsx';
import Footer from './Footer.jsx';

export default function AppLayout() {
  const isRouteMap = useLocation().pathname.startsWith('/route-map/');
  return (
    <div className="min-h-screen flex flex-col">
      <AnimatedBackground />
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      {!isRouteMap && <Footer />}
    </div>
  );
}