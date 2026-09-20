import React from 'react';
import { AccessibilityIcon } from 'lucide-react';
import ReportProblemForm from '@/components/forms/ReportProblemForm.jsx';
import { lbCategories } from '@/lib/sampleData.js';

export default function LowFloorRequest() {
  return (
    <ReportProblemForm
      caseType="LB"
      categories={lbCategories}
      title="低地板公車申請"
      subtitle="請填寫搭乘需求，我們將協助安排或提供服務。"
      Icon={AccessibilityIcon}
      iconColor="text-teal-600"
      iconBg="bg-teal-500/10"
      submitLabel="送出申請"
      successTitle="申請已送出！"
    />
  );
}