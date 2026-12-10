import { Suspense } from 'react'
import MobileWrapper from '@/components/layout/MobileWrapper'
import ResetPasswordScreen from '@/components/screens/ResetPasswordScreen'

// Page ouverte depuis le lien reçu par e-mail : /reinitialiser?token=...
export default function ReinitialiserPage() {
  return (
    <MobileWrapper>
      <Suspense>
        <ResetPasswordScreen />
      </Suspense>
    </MobileWrapper>
  )
}
