'use client';

import React, { useState } from 'react';

export function NewsletterForm() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(
    'Đăng ký đồng nghĩa với việc bạn đồng ý chính sách bảo mật.'
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setMessage('Cảm ơn bạn đã đăng ký! Mã ưu đãi mùa lễ sẽ được gửi tới email của bạn.');
    setEmail('');
  };

  return (
    <div>
      <form className="newsletter__form" onSubmit={handleSubmit}>
        <label htmlFor="newsletter-email" className="sr-only">
          Địa chỉ email của bạn
        </label>
        <input
          id="newsletter-email"
          className="newsletter__input"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Địa chỉ email của bạn"
        />
        <button type="submit" className="btn btn--primary">
          Đăng ký <span aria-hidden="true">↗</span>
        </button>
      </form>
      <p className="newsletter__consent">{message}</p>
    </div>
  );
}
