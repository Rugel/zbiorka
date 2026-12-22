'use client';

import React, { useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import { wasteCategoryOptions } from '../../utils/wasteCategories';
import { formatPostalCode } from '../../utils/postalCode';
import { municipalities } from '../lib/municipalities';

type PostalCodeOption = {
    postalCode: string;
    locations: string[];
};

export default function ScheduleForm() {
    const adminTokenStorageKey = 'trashalert-admin-token';
    const [locations, setLocations] = useState<string>('');
    const [postalCode, setPostalCode] = useState<string>('');
    const [postalCodes, setPostalCodes] = useState<PostalCodeOption[]>([]);
    const [dates, setDates] = useState<string>('');
    const [category, setCategory] = useState<string>('');
    const [adminToken, setAdminToken] = useState<string>('');
    const [status, setStatus] = useState<string | null>(null);
    const [municipality, setMunicipality] = useState<string>('');

    useEffect(() => {
        const municipalityQuery = municipality ? `?municipality=${encodeURIComponent(municipality)}` : '';
        fetch(`/api/postal-codes${municipalityQuery}`)
            .then((response) => response.ok ? response.json() : { postalCodes: [] })
            .then((data) => setPostalCodes(data.postalCodes || []))
            .catch(() => setPostalCodes([]));

        const savedAdminToken = localStorage.getItem(adminTokenStorageKey);
        if (savedAdminToken) {
            setAdminToken(savedAdminToken);
        }
    }, [municipality]);

    const wasteCategories = wasteCategoryOptions;

    const validatePostalCode = (code: string) => {
        const postalCodeRegex = /^\d{2}-\d{3}$/;
        return postalCodeRegex.test(code);
    };

    const handleSchedule = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        if (!municipality || !locations || !postalCode || !category || !dates) {
            setStatus('❌ Proszę wypełnić wszystkie pola.');
            Swal.fire({
                icon: 'error',
                title: 'Błąd!',
                text: 'Proszę wybrać gminę i wypełnić wszystkie pola formularza.',
                confirmButtonText: 'OK',
            });
            return;
        }

        if (!validatePostalCode(postalCode)) {
            setStatus('❌ Nieprawidłowy format kodu pocztowego.');
            Swal.fire({
                icon: 'error',
                title: 'Błąd!',
                text: 'Kod pocztowy musi być w formacie XX-XXX (np. 26-025).',
                confirmButtonText: 'OK',
            });
            return;
        }

        try {
            const locationList = locations.split(',').map(loc => loc.trim()).filter(loc => loc);
            if (locationList.length === 0) {
                setStatus('❌ Proszę podać co najmniej jedną miejscowość.');
                Swal.fire({
                    icon: 'error',
                    title: 'Błąd!',
                    text: 'Proszę podać co najmniej jedną miejscowość.',
                    confirmButtonText: 'OK',
                });
                return;
            }

            const dateArray = dates.replace(/\s/g, '').split(',').map(d => d.trim());

            const res = await fetch('/api/schedule', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-admin-token': adminToken },
                body: JSON.stringify({ locations: locationList, postalCode, dates: dateArray, category, municipality }),
            });

            const data = await res.json();

            if (!res.ok) {
                setStatus('❌ Coś poszło nie tak...');
                Swal.fire({
                    icon: 'error',
                    title: 'Błąd!',
                    text: data.error || 'Wystąpił błąd podczas zapisywania harmonogramu.',
                    confirmButtonText: 'OK',
                });
                return;
            }

            localStorage.setItem(adminTokenStorageKey, adminToken);
            setStatus('✅ Harmonogram zapisany!');
            Swal.fire({
                icon: 'success',
                title: 'Sukces!',
                text: `Harmonogram zapisany dla miejscowości: ${locationList.join(', ')}`,
                confirmButtonText: 'OK',
            });
        } catch (error) {
            setStatus('❌ Coś poszło nie tak...');
            Swal.fire({
                icon: 'error',
                title: 'Błąd!',
                text: error instanceof Error ? error.message : 'Wystąpił błąd sieciowy.',
                confirmButtonText: 'OK',
            });
        }
    };

    return (
        <main className="container">
            <h1 className="title">Dodaj harmonogram zbiórek</h1>
            <p className="description">
                <b>Wypełnij poniższe pola, aby dodać harmonogram zbiórek odpadów.</b>
            </p>
            <form onSubmit={handleSchedule} className="form">
                <div className="form-group">
                    <label htmlFor="municipality" className="label">Gmina</label>
                    <select
                        id="municipality"
                        name="municipality"
                        value={municipality}
                        onChange={(e) => setMunicipality(e.target.value)}
                        className="input"
                        required
                    >
                        <option value="" disabled>Wybierz gminę</option>
                        {municipalities.map((item) => (
                            <option key={item.slug} value={item.slug}>{item.name}</option>
                        ))}
                    </select>
                </div>
                <div className="form-group">
                    <label htmlFor="locations" className="label">
                        Miejscowości lub ulice
                    </label>
                    <input
                        type="text"
                        id="locations"
                        name="locations"
                        placeholder="Miejscowości lub ulice (oddzielone przecinkami, np. Długa, Krótka)"
                        value={locations}
                        onChange={(e) => setLocations(e.target.value)}
                        className="input"
                        required
                    />
                </div>
                <div className="form-group">
                    <label htmlFor="postalCode" className="label">
                        Kod pocztowy
                    </label>
                    <input
                        type="text"
                        id="postalCode"
                        name="postalCode"
                        placeholder="Kod pocztowy (np. 26-038)"
                        value={postalCode}
                        onChange={(e) => setPostalCode(formatPostalCode(e.target.value))}
                        className="input"
                        list="schedule-postal-codes"
                        inputMode="numeric"
                        maxLength={6}
                        required
                    />
                    <datalist id="schedule-postal-codes">
                        {postalCodes.map((option) => (
                            <option key={option.postalCode} value={option.postalCode} label={option.locations.join(', ')}>
                                {option.locations.join(', ')}
                            </option>
                        ))}
                    </datalist>
                </div>
                <div className="form-group">
                    <label htmlFor="category" className="label">
                        Kategoria odpadów
                    </label>
                    <select
                        id="category"
                        name="category"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="input"
                        required
                    >
                        <option value="" disabled>
                            Wybierz kategorię odpadów
                        </option>
                        {wasteCategories.map((cat) => (
                            <option key={cat.value} value={cat.value}>
                                {cat.label}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="form-group">
                    <label htmlFor="dates" className="label">
                        Daty zbiórek
                    </label>
                    <input
                        type="text"
                        id="dates"
                        name="dates"
                        placeholder="Daty zbiórek (np. 2025-03-18, 2025-04-15)"
                        value={dates}
                        onChange={(e) => setDates(e.target.value)}
                        className="input"
                        required
                    />
                </div>
                <div className="form-group">
                    <label htmlFor="adminToken" className="label">
                        Token administratora
                    </label>
                    <input
                        type="password"
                        id="adminToken"
                        name="adminToken"
                        autoComplete="off"
                        placeholder="Token administratora"
                        value={adminToken}
                        onChange={(e) => setAdminToken(e.target.value)}
                        className="input"
                        required
                    />
                </div>
                <button type="submit" className="button">
                    Zapisz harmonogram
                </button>
            </form>
            {status && <p className="status">{status}</p>}
        </main>
    );
}
