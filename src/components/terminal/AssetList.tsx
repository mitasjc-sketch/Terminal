import { Star, TrendingUp, TrendingDown, Clock } from 'lucide-react';
import { clsx } from 'clsx';

interface AssetListProps {
  coins: any[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function AssetList({ coins, selectedId, onSelect }: AssetListProps) {
  return (
    <table className="w-full text-left border-collapse text-sm">
      <thead className="sticky top-0 bg-[#0F0F0F] z-10 text-gray-500 text-[10px] uppercase border-b border-[#2A2A2A]">
        <tr>
          <th className="p-3 font-medium w-8">⭐</th>
          <th className="p-3 font-medium">Монета</th>
          <th className="p-3 font-medium text-right font-mono">Цена</th>
          <th className="p-3 font-medium text-right text-neon-green font-mono">% День</th>
          <th className="p-3 font-medium text-center">Score</th>
          <th className="p-3 font-medium">Тренд</th>
          <th className="p-3 font-medium text-right pr-4">Риск</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#1A1A1A]">
        {coins.map((coin) => {
          const isSelected = selectedId === coin.id;
          const isPositive = coin.price_change_24h > 0;
          
          return (
            <tr 
              key={coin.id}
              onClick={() => onSelect(coin.id)}
              className={clsx(
                "transition-colors cursor-pointer group",
                isSelected ? "bg-[#222222] border-l-2 border-neon-green" : "hover:bg-[#1A1A1A]"
              )}
            >
              <td className="p-3">
                 <Star 
                  className={clsx(
                    "w-3.5 h-3.5 transition-colors",
                    coin.is_favorite ? "text-amber fill-amber" : "text-gray-600 group-hover:text-gray-400"
                  )} 
                />
              </td>
              <td className="p-3">
                <div className="flex items-center space-x-2">
                  <span className="font-bold text-gray-100">{coin.symbol}</span>
                  <span className="text-[10px] text-gray-500 font-normal hidden md:inline">{coin.name}</span>
                </div>
              </td>
              <td className="p-3 text-right font-mono text-gray-300">
                {coin.price?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </td>
              <td className={clsx(
                "p-3 text-right font-mono whitespace-nowrap",
                isPositive ? "text-neon-green" : "text-neon-red"
              )}>
                {isPositive ? '↑' : '↓'} {Math.abs(coin.price_change_24h)}%
              </td>
              <td className="p-3 text-center">
                <span className={clsx(
                  "px-2 py-0.5 rounded text-[10px] font-bold border",
                  coin.score > 80 ? "bg-green-900 text-green-400 border-green-700" : 
                  coin.score > 50 ? "bg-orange-900 text-orange-400 border-orange-700" : 
                  "bg-red-900 text-red-400 border-red-700"
                )}>
                  {coin.score}
                </span>
              </td>
              <td className="p-3">
                <span className={isPositive ? "text-neon-green" : "text-neon-red"}>
                  {isPositive ? '↑' : '↓'} {coin.trend}
                </span>
              </td>
              <td className={clsx(
                "p-3 text-right pr-4",
                coin.risk === 'Low' ? 'text-green-500' : coin.risk === 'Medium' ? 'text-amber' : 'text-neon-red'
              )}>
                {coin.risk}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
