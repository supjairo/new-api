/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { act, render, screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider, initReactI18next } from 'react-i18next'
import { beforeEach, expect, it, vi } from 'vitest'

import { BillingHistoryDialog } from '@/features/wallet/components/dialogs/billing-history-dialog'
import en from '@/i18n/locales/en.json'
import zh from '@/i18n/locales/zh.json'
import { api } from '@/lib/api'

import { RechargeFormCard } from '../components/recharge-form-card'

const i18n = createInstance()

beforeEach(async () => {
  await i18n.use(initReactI18next).init({
    lng: 'zh',
    fallbackLng: false,
    nsSeparator: false,
    resources: { en, zh },
    interpolation: { escapeValue: false },
  })
})

it('translates billing history statuses and updates them when the language changes', async () => {
  vi.spyOn(api, 'get').mockResolvedValue({
    data: {
      success: true,
      data: {
        total: 3,
        items: ['success', 'pending', 'expired'].map((status, id) => ({
          id,
          status,
          amount: 10,
          money: 10,
          trade_no: `order-${id}`,
          payment_method: 'stripe',
          create_time: 1,
        })),
      },
    },
  })
  render(
    <I18nextProvider i18n={i18n}>
      <BillingHistoryDialog open onOpenChange={vi.fn()} />
    </I18nextProvider>
  )
  await screen.findByText('order-0')
  for (const label of ['成功', '待确认', '已过期']) {
    expect(screen.getByText(label)).toBeVisible()
  }
  await act(() => i18n.changeLanguage('en'))
  for (const label of ['Success', 'Pending', 'Expired']) {
    expect(screen.getByText(label)).toBeVisible()
  }
})

it('shows the top-up bonus converted from quota instead of the raw quota value', async () => {
  vi.spyOn(api, 'get').mockResolvedValue({
    data: {
      success: true,
      data: {
        total: 1,
        items: [
          {
            id: 1,
            status: 'success',
            amount: 100,
            money: 97,
            trade_no: 'bonus-order',
            payment_method: 'alipay',
            create_time: 1,
            bonus_quota: 5000000,
          },
        ],
      },
    },
  })
  render(
    <I18nextProvider i18n={i18n}>
      <BillingHistoryDialog open onOpenChange={vi.fn()} />
    </I18nextProvider>
  )
  await screen.findByText('bonus-order')
  expect(screen.queryByText('+$5,000,000')).not.toBeInTheDocument()
  expect(screen.getByText('+$10')).toBeVisible()
})

it.each([
  {
    priceRatio: 7.3,
    usdExchangeRate: 1,
    paid: '584',
    full: '146',
    base: '100',
    credited: '110',
    plain: '20',
    bonusOnlyBase: '50',
    bonusOnlyPaid: '365',
    bonusOnlyCredited: '60',
    discountOnlyBase: '80',
    discountOnlyPaid: '525.6',
  },
  {
    priceRatio: 0.000123,
    usdExchangeRate: 1,
    paid: '0.0098',
    full: '0.0025',
    base: '100',
    credited: '110',
    plain: '20',
    bonusOnlyBase: '50',
    bonusOnlyPaid: '0.0062',
    bonusOnlyCredited: '60',
    discountOnlyBase: '80',
    discountOnlyPaid: '0.0089',
  },
  {
    priceRatio: 7.3,
    usdExchangeRate: 7.3,
    paid: '584',
    full: '146',
    base: '730',
    credited: '803',
    plain: '146',
    bonusOnlyBase: '365',
    bonusOnlyPaid: '365',
    bonusOnlyCredited: '438',
    discountOnlyBase: '584',
    discountOnlyPaid: '525.6',
  },
])(
  'shows credited totals including bonuses with unchanged payment precision at price ratio $priceRatio and display rate $usdExchangeRate',
  async (scenario) => {
    render(
      <I18nextProvider i18n={i18n}>
        <RechargeFormCard
          topupInfo={{
            enable_online_topup: true,
            enable_stripe_topup: false,
            pay_methods: [],
            min_topup: 1,
            stripe_min_topup: 1,
            amount_options: [100, 20, 50, 80],
            discount: {},
            bonus: { 100: 20, 50: 20, 80: 10 },
          }}
          presetAmounts={[
            { value: 100, discount: 0.8, bonus: 10 },
            { value: 20 },
            { value: 50 },
            { value: 80, discount: 0.9, bonus: 0 },
          ]}
          selectedPreset={null}
          topupAmount={1}
          paymentAmount={scenario.priceRatio}
          priceRatio={scenario.priceRatio}
          usdExchangeRate={scenario.usdExchangeRate}
          calculating={false}
          paymentLoading={null}
          redemptionCode=''
          redeeming={false}
          onSelectPreset={vi.fn()}
          onTopupAmountChange={vi.fn()}
          onPaymentMethodSelect={vi.fn()}
          onRedemptionCodeChange={vi.fn()}
          onRedeem={vi.fn()}
        />
      </I18nextProvider>
    )
    expect(
      screen.getByRole('button', { name: new RegExp(`^${scenario.base} `) })
    ).toHaveTextContent(`实付 ${scenario.paid} • 到账 ${scenario.credited}`)
    expect(
      screen.getByRole('button', { name: new RegExp(`^${scenario.plain} `) })
    ).toHaveTextContent(`支付 ${scenario.full}`)
    expect(
      screen.getByRole('button', {
        name: new RegExp(`^${scenario.bonusOnlyBase} `),
      })
    ).toHaveTextContent(
      `实付 ${scenario.bonusOnlyPaid} • 到账 ${scenario.bonusOnlyCredited}`
    )
    expect(
      screen.getByRole('button', {
        name: new RegExp(`^${scenario.discountOnlyBase} `),
      })
    ).toHaveTextContent(`支付 ${scenario.discountOnlyPaid}`)
    expect(screen.queryByText(/节省/)).not.toBeInTheDocument()
    expect(
      screen
        .getByRole('button', { name: new RegExp(`^${scenario.plain} `) })
        .querySelector('.text-rose-500')
    ).toBeNull()
    expect(screen.getByPlaceholderText('最低 1')).toBeVisible()
    await act(() => i18n.changeLanguage('en'))
    expect(
      screen.getByRole('button', { name: new RegExp(`^${scenario.base} `) })
    ).toHaveTextContent(`Pay ${scenario.paid} • Receive ${scenario.credited}`)
    expect(
      screen.getByRole('button', { name: new RegExp(`^${scenario.plain} `) })
    ).toHaveTextContent(`Pay ${scenario.full}`)
    expect(screen.getByPlaceholderText('Minimum 1')).toBeVisible()
  }
)
