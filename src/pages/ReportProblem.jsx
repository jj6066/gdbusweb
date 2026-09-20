import React from 'react';
import { MessageSquareWarning } from 'lucide-react';
import ReportProblemForm from '@/components/forms/ReportProblemForm.jsx';
import { cpCategories } from '@/lib/sampleData.js';

export default function ReportProblem() {
  return (
    <ReportProblemForm
      caseType="CP"
      categories={cpCategories}
      title="公車服務問題"
      subtitle="請告訴我們發生了什麼事，我們將盡快處理。"
      Icon={MessageSquareWarning}
      iconColor="text-orange-500"
      iconBg="bg-orange-500/10"
      submitLabel="送出申訴"
      successTitle="申訴已送出！"
    />
  );
}