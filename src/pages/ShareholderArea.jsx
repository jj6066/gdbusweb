import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Briefcase } from 'lucide-react';
import { motion } from 'framer-motion';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { Card, CardContent } from '@/components/ui/card.jsx';

export default function ShareholderArea() {
  const { isElderly } = useElderlyMode();

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 md:py-12">
      <Link
        to="/info-center"
        className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6 text-sm"
      >
        <ArrowLeft className="w-4 h-4" /> 返回資訊專區
      </Link>

      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center">
            <Briefcase className="w-6 h-6 text-primary" />
          </div>
          <h1 className={cn("font-extrabold text-foreground", isElderly ? "text-3xl" : "text-2xl")}>
            股務專區
          </h1>
        </div>
        <p className={cn("text-muted-foreground", isElderly ? "text-lg" : "text-base")}>
          公司股務相關資訊公告
        </p>
      </motion.div>

      <Card className="border border-border shadow-sm">
        <CardContent className={cn("p-8 text-center text-muted-foreground", isElderly ? "text-lg" : "text-base")}>
          目前無新資訊
        </CardContent>
      </Card>
    </div>
  );
}