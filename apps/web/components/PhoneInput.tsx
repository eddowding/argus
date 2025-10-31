'use client'

import React from 'react'
import PhoneInputWithCountry, { Country } from 'react-phone-number-input'
import 'react-phone-number-input/style.css'
import { isValidPhone } from '@/lib/utils/phone'

interface PhoneInputProps {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  className?: string
  placeholder?: string
  defaultCountry?: Country
  id?: string
  name?: string
  required?: boolean
  error?: boolean
}

export default function PhoneInput({
  value,
  onChange,
  disabled = false,
  className = '',
  placeholder = '+1 (555) 000-0000',
  defaultCountry = 'GB',
  id,
  name,
  required = false,
  error = false,
}: PhoneInputProps) {
  const handleChange = (newValue: string | undefined) => {
    onChange(newValue || '')
  }

  // Check if the current value is valid
  const isValid = value ? isValidPhone(value) : true // Don't show error for empty

  const borderColor = error || (!isValid && value)
    ? 'border-red-300'
    : 'border-gray-200'

  const focusColor = error || (!isValid && value)
    ? 'focus-within:ring-red-400 focus-within:border-red-400'
    : 'focus-within:ring-lime-400 focus-within:border-lime-400'

  return (
    <div className={className}>
      <PhoneInputWithCountry
        id={id}
        name={name}
        international
        defaultCountry={defaultCountry}
        value={value}
        onChange={handleChange}
        disabled={disabled}
        placeholder={placeholder}
        required={required}
        className={`phone-input-unified ${borderColor} ${focusColor} ${disabled ? 'opacity-50' : ''}`}
      />
      {!isValid && value && (
        <p className="mt-2 text-sm text-red-600">
          Please enter a valid phone number with country code
        </p>
      )}
    </div>
  )
}
