import React from 'react';
import { UnifiedAuthCard } from '../components/UnifiedAuthCard';

export default function Login() {
  return (
    <div className="min-h-screen bg-[#F4F4F7] flex items-center justify-center p-4">
      <UnifiedAuthCard showFooterLinks />
    </div>
  );
}
