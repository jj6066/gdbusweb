import React from 'react';
import { Phone, Headphones, Bus, ExternalLink, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button.jsx';
import { useElderlyMode } from '@/lib/ElderlyModeContext.jsx';
import { cn } from '@/lib/utils.js';
import { Link } from 'react-router-dom';

export default function CustomerService() {
  const { isElderly } = useElderlyMode();

  return (
    <section className="rounded-2xl bg-gradient-to-br from-primary/5 to-accent/5 border border-primary/10 p-6 md:p-8">
      <div className="flex items-center gap-2.5 mb-5">
        <Headphones className="w-5 h-5 text-primary" />
        <h2 className={cn("font-bold text-foreground", isElderly ? "text-2xl" : "text-xl")}>
          其他服務
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <a href="tel:0800-GDBUS">
          <Button
            variant="outline"
            className={cn(
              "w-full rounded-xl bg-white hover:bg-primary hover:text-primary-foreground gap-2.5 border-primary/20 transition-all",
              isElderly ? "h-16 text-lg" : "h-14 text-base"
            )}>
            
            <Phone className="w-5 h-5" />
            撥打 (07)366-1986
          </Button>
        </a>

        <Link to="/recruit">
          <Button
            variant="outline"
            className={cn(
              "w-full rounded-xl bg-white hover:bg-accent hover:text-accent-foreground gap-2.5 border-accent/30 text-accent transition-all",
              isElderly ? "h-16 text-lg" : "h-14 text-base"
            )}>
            <Bus className="w-5 h-5" />
            人才招募
          </Button>
        </Link>
        <a href="https://thix180server.com/SBOMS_DRIVER/pagLogin.aspx" target="_blank" rel="noopener noreferrer">
          <Button
            variant="outline"
            className={cn(
              "w-full rounded-xl bg-white hover:bg-accent hover:text-accent-foreground gap-2.5 border-accent/30 transition-all text-[#238b5c]",
              isElderly ? "h-16 text-lg" : "h-14 text-base"
            )}>
            <ExternalLink className="w-5 h-5" />
            員工專區
          </Button>
        </a>

        <Link to="/links">
          <Button
            variant="outline"
            className={cn(
              "w-full rounded-xl bg-white hover:bg-primary hover:text-primary-foreground gap-2.5 border-primary/20 transition-all text-primary",
              isElderly ? "h-16 text-lg" : "h-14 text-base"
            )}>
            <Link2 className="w-5 h-5" />
            相關連結
          </Button>
        </Link>
      </div>
    </section>);

}