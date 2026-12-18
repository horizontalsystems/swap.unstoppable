import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AssetValue,
  Chain,
  CosmosChain,
  CosmosChains,
  EVMChain,
  EVMChains,
  FeeOption,
  isGasAsset,
  USwapNumber,
  UTXOChain,
  UTXOChains
} from '@uswap/core'
import { estimateTransactionFee } from '@uswap/toolboxes/cosmos'
import { getProvider } from '@uswap/toolboxes/evm'
import { Asset } from '@/components/swap/asset'
import { useAssetFrom } from '@/hooks/use-swap'
import { useWallets } from '@/hooks/use-wallets'
import { getAssetBalance } from '@/lib/api'
import { isRobinhoodChain } from '@/lib/robinhood/asset-list'
import { getRobinhoodBalance } from '@/lib/robinhood/balance'
import { getUSwap } from '@/lib/wallets'
import { WalletAccount } from '@/store/wallets-store'

type UseBalance = {
  balance?: {
    total: USwapNumber
    spendable: USwapNumber
  } | null
  refetch: () => void
  isLoading: boolean
  error: Error | null
}

// Without a source: the Swap tab's sell asset in the selected account. The Split and Send tabs pass their own
// asset and the account connected on its chain, as they do not touch the Swap tab's selection.
export const useBalance = (source?: { asset?: Asset; account?: WalletAccount | null }): UseBalance => {
  const uSwap = getUSwap()
  const swapAssetFrom = useAssetFrom()
  const { selected: swapSelected } = useWallets()
  const assetFrom = source ? source.asset : swapAssetFrom
  const selected = source ? source.account : swapSelected
  const queryClient = useQueryClient()

  const {
    data: balance,
    refetch,
    isLoading,
    error
  } = useQuery({
    queryKey: ['balance', assetFrom?.identifier, selected?.provider, selected?.address],
    queryFn: async () => {
      if (!selected || !assetFrom) {
        return null
      }

      const wallet = uSwap.getWallet(selected.provider, assetFrom.chain)

      if (!wallet) {
        return null
      }

      let value = AssetValue.from({ chain: assetFrom.chain, value: 0 })

      const finder = (b: AssetValue) => {
        const symbolPart = b.isSynthetic || b.isTradeAsset ? b.ticker : b.symbol
        const id = `${b.chain}.${symbolPart}`
        return id.toLowerCase() === assetFrom.identifier.toLowerCase()
      }

      // Stellar locks part of the balance (reserve, open offers); the toolbox returns what is spendable
      if (assetFrom.chain === Chain.Stellar && 'getSpendableBalance' in wallet) {
        const [balances, spendableBalances] = await Promise.all([wallet.getBalance(wallet.address), wallet.getSpendableBalance(wallet.address)])
        const zero = AssetValue.from({ chain: assetFrom.chain, value: 0 })
        return { total: balances.find(finder) ?? zero, spendable: spendableBalances.find(finder) ?? zero }
      }

      // The aggregator's /balance has no Robinhood Chain, so its balances come from the chain's own
      // RPC. Gas is still estimated below like any other EVM chain.
      if (isRobinhoodChain(assetFrom.chain)) {
        value = await getRobinhoodBalance(selected.address, assetFrom)
      } else if (assetFrom.chain === Chain.Near) {
        const balances = await getAssetBalance(assetFrom.chain, wallet.address, assetFrom.identifier)
        const balance = balances.find(finder)

        if (balance) value = balance
      } else if ('getBalance' in wallet) {
        const balances = await queryClient.ensureQueryData({
          queryKey: ['account-balance', assetFrom.chain, wallet.address],
          queryFn: () => wallet.getBalance(wallet.address, false),
          staleTime: 30_000
        })
        const balance = balances.find(finder)

        if (balance) value = balance
      }

      const estimateFee = async () => {
        try {
          if (EVMChains.includes(assetFrom.chain as EVMChain)) {
            const gasLimit = 300_000n

            // Use the chain's configured RPC for gas, not the wallet's injected provider (which a
            // multi-chain wallet keeps on one network — e.g. Polygon's gwei would zero out ETH).
            const provider = await getProvider(assetFrom.chain as EVMChain)
            const { gasPrice, maxFeePerGas, maxPriorityFeePerGas } = await provider.getFeeData()

            if (gasPrice) {
              return USwapNumber.fromBigInt(gasPrice * gasLimit, assetFrom.decimals)
            }

            if (maxFeePerGas && maxPriorityFeePerGas) {
              const fee = (maxFeePerGas + maxPriorityFeePerGas) * gasLimit
              return USwapNumber.fromBigInt(fee, assetFrom.decimals)
            }

            return new USwapNumber(0)
          } else if (UTXOChains.includes(assetFrom.chain as UTXOChain)) {
            const utxoWallet = uSwap.getWallet<UTXOChain>(selected.provider, assetFrom.chain as UTXOChain)
            return await utxoWallet.estimateTransactionFee({
              recipient: selected.address,
              sender: selected.address,
              assetValue: value,
              memo: '00000000000000000000000000000000000000000000000000000000000000000000000000000000', // 80 chars
              feeOptionKey: FeeOption.Fast
            })
          } else if (CosmosChains.includes(assetFrom.chain as CosmosChain)) {
            return estimateTransactionFee({ assetValue: value })
          } else if (assetFrom.chain === Chain.Tron) {
            return new USwapNumber(1)
          }
        } catch (e) {
          console.log({ e })
        }

        return new USwapNumber(0)
      }

      const fee = isGasAsset({ chain: assetFrom.chain, symbol: assetFrom.ticker }) && value.gt(0) ? await estimateFee() : new USwapNumber(0)

      return {
        total: value,
        spendable: value.gt(fee) ? value.sub(fee) : new USwapNumber(0)
      }
    },
    enabled: !!(selected && assetFrom),
    retry: false,
    refetchOnMount: false
  })

  return {
    balance,
    refetch,
    isLoading,
    error
  }
}
