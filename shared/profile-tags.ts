export const tagGroups: Record<string, string[]> = {
    'Traditions & liturgy': [
        'Traditional', 'Modern', 'Charismatic', 'Eastern Catholic', 'Latin Catholic',
        'Byzantine', 'Maronite', 'Ordinariate', 'Traditional Latin Mass', 'Novus Ordo',
        'Divine Liturgy', 'Gregorian Chant', 'Sacred Music', 'Sacred Art',
    ],
    Theology: [
        'Thomist', 'Neothomist', 'Augustinian', 'Scotist', 'Molinist', 'Personalist',
        'Scholasticism', 'Church Fathers', 'Apologetics', 'Scripture', 'Church History',
        'Catholic Social Teaching', 'Theology of the Body', 'Mariology',
    ],
    Spirituality: [
        'Benedictine', 'Carmelite', 'Dominican', 'Franciscan', 'Ignatian', 'Salesian',
        'Cistercian', 'Monastic', 'Contemplative', 'Little Way', 'Spiritual Exercises',
        'Works of Mercy', 'Family Prayer', 'Pro-Life',
    ],
    Devotions: [
        'Rosary', 'Divine Mercy', 'Eucharistic Adoration', 'Sacred Heart', 'Immaculate Heart',
        'Liturgy of the Hours', 'Lectio Divina', 'Jesus Prayer', 'Angelus', 'Novenas',
        'Stations of the Cross', 'Morning Offering', 'Daily Examen', 'First Fridays',
        'First Saturdays', 'Marian Consecration', 'Holy Souls', 'Our Lady of Guadalupe',
        'Our Lady of Fatima', 'Our Lady of Lourdes', 'Our Lady of Mount Carmel',
    ],
    Saints: [
        'St. Agnes', 'St. Alphonsus Liguori', 'St. Ambrose', 'St. Andrew', 'St. Anne',
        'St. Anthony of Padua', 'St. Augustine', 'St. Benedict', 'St. Bernadette',
        'St. Bonaventure', 'St. Catherine of Siena', 'St. Cecilia', 'St. Clare of Assisi',
        'St. Dominic', 'St. Edith Stein', 'St. Elizabeth Ann Seton', 'St. Faustina',
        'St. Francis of Assisi', 'St. Francis de Sales', 'St. Francis Xavier',
        'St. Gabriel', 'St. Gianna Molla', 'St. Hildegard of Bingen', 'St. Ignatius of Loyola',
        'St. Jerome', 'St. Joan of Arc', 'St. John Bosco', 'St. John Paul II',
        'St. John Vianney', 'St. John of the Cross', 'St. John the Baptist',
        'St. Joseph', 'St. Josephine Bakhita', 'St. Juan Diego', 'St. Jude',
        'St. Kateri Tekakwitha', 'St. Louis de Montfort', 'St. Lucy', 'St. Luke',
        'St. Mark', 'St. Martha', 'St. Mary Magdalene', 'St. Matthew', 'St. Maximilian Kolbe',
        'St. Michael', 'St. Monica', 'St. Padre Pio', 'St. Patrick', 'St. Paul',
        'St. Peter', 'St. Philip Neri', 'St. Raphael', 'St. Rita', 'St. Rose of Lima',
        'St. Teresa of Avila', 'St. Teresa of Calcutta', 'St. Therese of Lisieux',
        'St. Thomas Aquinas', 'St. Thomas More', 'St. Vincent de Paul',
    ],
};

export const featuredTags = ['Traditional', 'Modern', 'Neothomist', 'Rosary', 'St. Joseph', 'St. Therese of Lisieux'];
export const catalog = Object.values(tagGroups).flat();

export function normalizeTag(tag: string) {
    return tag.trim().replace(/\s+/g, ' ').normalize('NFC');
}

export function searchKey(tag: string) {
    return normalizeTag(tag).toLowerCase()
        .normalize('NFD').replace(/\p{M}/gu, '').replace(/^(?:saint|st\.?)\s+/, 'st ')
        .replace(/^neo[- ]thomist/, 'neothomist');
}

const names = new Map(catalog.map(tag => [searchKey(tag), tag]));
names.set('st therese', 'St. Therese of Lisieux');

export function canonicalTag(value: string) {
    return names.get(searchKey(value)) ?? normalizeTag(value);
}

export function uniqueTags(tags: string[]) {
    return [...new Map(tags.map(canonicalTag).map(tag => [tag.toLowerCase(), tag])).values()];
}
