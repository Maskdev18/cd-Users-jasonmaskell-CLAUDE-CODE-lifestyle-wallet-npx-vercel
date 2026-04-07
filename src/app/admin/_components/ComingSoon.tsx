import { Construction } from 'lucide-react';

export default function ComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <div className="max-w-6xl">
      <div className="mb-8">
        <h1 className="text-white text-2xl font-bold">{title}</h1>
      </div>
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-16 flex flex-col items-center justify-center text-center">
        <div className="w-14 h-14 bg-slate-800 rounded-2xl flex items-center justify-center mb-4">
          <Construction size={28} className="text-amber-400" />
        </div>
        <h2 className="text-white font-semibold text-lg mb-2">Coming Soon</h2>
        <p className="text-slate-400 text-sm max-w-sm">{description}</p>
      </div>
    </div>
  );
}
