import { MetadataRoute } from 'next'
import { municipalities, slugifyLocation } from './lib/municipalities'

export default function sitemap(): MetadataRoute.Sitemap {
    const baseUrl = 'https://zbiorka.vercel.app'

    const municipalityPages = municipalities.flatMap((municipality) => [
        {
            url: `${baseUrl}/gminy/${municipality.slug}`,
            lastModified: new Date(),
            changeFrequency: 'weekly' as const,
            priority: 0.9,
        },
        ...municipality.locationNames.map((location) => ({
            url: `${baseUrl}/gminy/${municipality.slug}/${slugifyLocation(location)}`,
            lastModified: new Date(),
            changeFrequency: 'weekly' as const,
            priority: 0.8,
        })),
    ])

    return [
        ...municipalityPages,
        {
            url: baseUrl,
            lastModified: new Date(),
            changeFrequency: 'weekly',
            priority: 1,
        },
        {
            url: `${baseUrl}/subscribe`,
            lastModified: new Date(),
            changeFrequency: 'monthly',
            priority: 0.8,
        },
        {
            url: `${baseUrl}/unsubscribe`,
            lastModified: new Date(),
            changeFrequency: 'monthly',
            priority: 0.8,
        },
        {
            url: `${baseUrl}/contact`,
            lastModified: new Date(),
            changeFrequency: 'monthly',
            priority: 0.8,
        },
        {
            url: `${baseUrl}/cookies`,
            lastModified: new Date(),
            changeFrequency: 'monthly',
            priority: 0.5,
        },
    ]
}
