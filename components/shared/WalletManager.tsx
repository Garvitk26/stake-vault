'use client'

import React, { useState, useEffect } from 'react'
import { useWallet } from '@/context/WalletContext'
import { getXLMBalance, fundWithFriendbot } from '@/lib/stellar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Loader2, Wallet, AlertTriangle, CheckCircle2, RefreshCw, Copy, Unlink, Info, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export default function WalletManager() {
  const { address, isConnected, isConnecting, error: walletError, connect, disconnect } = useWallet()
  const [balance, setBalance] = useState<number>(0)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isFunding, setIsFunding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (isConnected && address) {
      const fetchBalance = async () => {
        const bal = await getXLMBalance(address)
        setBalance(bal)
      }
      fetchBalance()
      const interval = setInterval(fetchBalance, 60000)
      return () => clearInterval(interval)
    }
  }, [isConnected, address])

  const handleRefresh = async () => {
    setIsRefreshing(true)
    const bal = await getXLMBalance(address)
    setBalance(bal)
    setTimeout(() => setIsRefreshing(false), 1000)
  }

  const handleFund = async () => {
    setIsFunding(true)
    setError(null)
    try {
      const result = await fundWithFriendbot(address)
      if (result.success) {
        await handleRefresh()
      } else {
        setError(result.message)
      }
    } catch (err) {
      setError('Friendbot error. Try again.')
    } finally {
      setIsFunding(false)
    }
  }

  if (isConnecting) {
    return (
      <Card className="border-violet-500/20 bg-black/40 backdrop-blur-md">
        <CardContent className="flex flex-col items-center justify-center p-12 gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
          <p className="text-sm font-bold text-violet-400 animate-pulse">Initializing Wallet Kit...</p>
        </CardContent>
      </Card>
    )
  }

  if (!isConnected) {
    return (
      <Card className="border-violet-500/30 bg-black/40 backdrop-blur-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-violet-500/10">
            <Wallet className="h-6 w-6 text-violet-500" />
          </div>
          <CardTitle>Stellar Multi-Wallet Access</CardTitle>
          <CardDescription>Connect with Freighter, xBull, Hana, or Albedo</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            className="w-full h-12 bg-violet-600 hover:bg-violet-500 font-bold text-white transition-all shadow-lg shadow-violet-500/20" 
            onClick={connect}
          >
            <Search className="h-4 w-4 mr-2" />
            Launch Wallet Discovery
          </Button>
          {(walletError || error) && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20">
              <p className="text-xs text-rose-500 text-center font-bold italic">{walletError || error}</p>
            </div>
          )}
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-violet-500/40 bg-[#0a0812] shadow-2xl overflow-hidden group">
      <div className="bg-violet-600/10 px-6 py-3 flex items-center justify-between border-b border-violet-500/20">
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[10px] font-black uppercase tracking-widest text-violet-400">Vault Session Active</span>
        </div>
        <Badge variant="outline" className="text-[8px] font-black border-violet-500/30 text-violet-400 bg-violet-500/5">TESTNET</Badge>
      </div>
      
      <CardContent className="p-6 space-y-6">
        <div className="space-y-2">
          <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50">Authenticated Identity</label>
          <div className="flex items-center gap-2 group/addr">
            <code className="flex-1 rounded-xl bg-white/5 px-4 py-3 text-sm font-mono tracking-tight border border-white/5 transition-all group-hover/addr:border-violet-500/30">
              {address.slice(0, 10)}...{address.slice(-10)}
            </code>
            <Button variant="ghost" size="icon" className="h-10 w-10 hover:bg-violet-500/10" onClick={() => {
              navigator.clipboard.writeText(address)
              setCopied(true)
              setTimeout(() => setCopied(false), 2000)
            }}>
              {copied ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50">XLM Liquidity</label>
            <button onClick={handleRefresh} disabled={isRefreshing} className="text-violet-500/50 hover:text-violet-500 transition-colors">
              <RefreshCw className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")} />
            </button>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-black text-white tracking-tighter tabular-nums">
              {balance.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 4 })}
            </span>
            <span className="text-sm font-black text-violet-500 uppercase italic">XLM</span>
          </div>
          
          {balance === 0 && (
            <Button size="sm" variant="outline" className="w-full mt-4 border-violet-500/20 bg-violet-500/5 text-violet-400 font-bold hover:bg-violet-500 hover:text-white" onClick={handleFund} disabled={isFunding}>
              {isFunding ? <Loader2 className="h-3 w-3 animate-spin mr-2" /> : <Info className="h-3 w-3 mr-2" />}
              Top up via Friendbot
            </Button>
          )}
        </div>

        <Button 
          variant="ghost" 
          className="w-full text-muted-foreground/40 hover:text-rose-500 hover:bg-rose-500/5 text-[10px] font-black uppercase tracking-[0.2em]" 
          onClick={disconnect}
        >
          <Unlink className="h-3 w-3 mr-2" />
          End Session
        </Button>
      </CardContent>
    </Card>
  )
}
