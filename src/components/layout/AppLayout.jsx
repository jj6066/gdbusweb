import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import MainNav from './MainNav.jsx';
import Footer from './Footer.jsx';
import AnimatedBackground from './AnimatedBackground.jsx';

export default function AppLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      <AnimatedBackground />
      <Navbar />
      <MainNav />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}