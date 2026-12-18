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
        // A deposit order past its deadline with no deposit seen here. That is not proof none was made (the
        // history may be opened only afterwards), so the order is expired only once the server has seen none
        // either. A deposit channel without an expiration stays open — keep tracking it.
        const pastDeadline =
          !!tx.addressDeposit && !tx.hash && tx.status === 'not_started' && !!tx.expiration && tx.expiration < new Date().getTime() / 1000

        // pre-v2 records have no uuid and can no longer be tracked
        if (!tx.uuid && !tx.splitUuid) {
          if (pastDeadline) setTransactionStatus(tx.uid, 'expired')
          else setTransactionDetails(tx.uid, { status: 'unknown' })
          return null
        }

        const track = tx.splitUuid
          ? getSplitTrack({ splitUuid: tx.splitUuid, inboundTxHash: tx.hash })
          : getTrack({ uuid: tx.uuid!, inboundTxHash: tx.hash })

        return track
          .then(data => {
            if (pastDeadline && (data.status === 'not_started' || data.status === 'unknown')) {
              setTransactionStatus(tx.uid, 'expired')
              return null
            }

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
