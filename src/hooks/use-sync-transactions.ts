import { useQueries } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import { getSplitTrack, getTrack } from '@/lib/api'
import { isTxPending, isTxTerminal, usePendingTransactions, useSetTransactionDetails, useSetTransactionStatus } from '@/store/transaction-store'

export const useSyncTransactions = () => {
  const pendingTransactions = usePendingTransactions()
  const setTransactionDetails = useSetTransactionDetails()
  const setTransactionStatus = useSetTransactionStatus()

  const queries = pendingTransactions.map(tx => {
    return {
      queryKey: ['transaction', tx.uid],
      enabled: isTxPending(tx.status) || (!tx.details && !isTxTerminal(tx.status)),
      refetchInterval: 5_000,
      refetchIntervalInBackground: false,
      queryFn: () => {
        // a deposit channel without an expiration stays open — keep tracking it
        if (tx.addressDeposit && !tx.hash && tx.status === 'not_started' && tx.expiration && tx.expiration < new Date().getTime() / 1000) {
          setTransactionStatus(tx.uid, 'expired')
          return null
        }

        // pre-v2 records have no uuid and can no longer be tracked
        if (!tx.uuid && !tx.splitUuid) {
          setTransactionDetails(tx.uid, { status: 'unknown' })
          return null
        }

        const track = tx.splitUuid
          ? getSplitTrack({ splitUuid: tx.splitUuid, inboundTxHash: tx.hash })
          : getTrack({ uuid: tx.uuid!, inboundTxHash: tx.hash })

        return track
          .then(data => {
            setTransactionDetails(tx.uid, data)
            return data
          })
          .catch(error => {
            if (error instanceof AxiosError && error.response?.data?.error === 'txLogsParsingError') {
              setTransactionStatus(tx.uid, 'unknown')
              return null
            }

            throw error
          })
      }
    }
  })

  useQueries({ queries })
}
