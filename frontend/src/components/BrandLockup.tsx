import Image from "next/image";

type BrandLockupVariant = "navbar" | "auth" | "sidebar";

interface BrandLockupProps {
  variant?: BrandLockupVariant;
}

export default function BrandLockup({ variant = "navbar" }: BrandLockupProps) {
  if (variant === "auth") {
    return (
      <div className="flex flex-col items-center gap-3 mb-6">
        <div className="flex items-center justify-center gap-4">
          <div className="h-10 w-36 relative">
            <Image src="/logos/petsaude.png" alt="PET-Saúde GT 03" fill className="object-contain" />
          </div>
          <div className="h-8 w-px bg-slate-200" aria-hidden="true" />
          <div className="h-10 w-20 relative">
            <Image src="/logos/afranio.png" alt="Prefeitura de Afrânio" fill className="object-contain" />
          </div>
        </div>
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--color-brand-green)]/10 border border-[var(--color-brand-green)]/25 text-[var(--color-brand-blue-dark)] text-xs font-bold tracking-wide">
          <span className="h-2 w-2 rounded-full bg-[var(--color-brand-green)]" />
          PET-Saúde GT 03 • Afrânio - PE
        </span>
      </div>
    );
  }

  if (variant === "sidebar") {
    return (
      <div className="flex items-center gap-2.5">
        <div className="h-8 w-28 relative shrink-0">
          <Image src="/logos/petsaude.png" alt="PET-Saúde GT 03" fill className="object-contain object-left" />
        </div>
        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[var(--color-brand-orange)]/10 text-[var(--color-brand-orange)] border border-[var(--color-brand-orange)]/25 whitespace-nowrap">
          GT 03
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 sm:gap-2.5">
      <div className="h-7 w-24 sm:h-8 sm:w-28 relative shrink-0">
        <Image src="/logos/petsaude.png" alt="PET-Saúde GT 03" fill className="object-contain object-left" />
      </div>
      <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-[var(--color-brand-orange)]/10 text-[var(--color-brand-orange)] border border-[var(--color-brand-orange)]/25 whitespace-nowrap">
        GT 03
      </span>
      <div className="hidden sm:block h-6 w-px bg-slate-200 mx-0.5" aria-hidden="true" />
      <div className="hidden sm:block h-8 w-[68px] relative shrink-0">
        <Image src="/logos/afranio.png" alt="Prefeitura de Afrânio" fill className="object-contain" />
      </div>
    </div>
  );
}
