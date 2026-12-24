/**
 * A real photo for every kind of produce, by product id. All are free to use without a credit under the
 * Unsplash and Pexels licences; each one was looked at to check it shows the right crop.
 */
const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?w=800&q=80`;
const pexels = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`;

export const PRODUCE_PHOTOS: Record<string, string> = {
    p1: unsplash("1553279768-865429fa0078"), // mangoes
    p2: unsplash("1618512496248-a07fe83aa8cb"), // red onions
    p3: unsplash("1586201375761-83865001e31c"), // loose rice, Pierre Bamin
    p4: unsplash("1776089770931-e422e57f760c"), // coriander, Natalie Kinnear
    p5: unsplash("1558408525-1092038389ae"), // okra, Elianna Friedman
    p6: unsplash("1576763595295-c0371a32af78"), // green chillies
    p7: unsplash("1795141245779-3e0d7d2e8ec1"), // custard apple
    p8: unsplash("1518977676601-b53f82aba655"), // potatoes
    p9: unsplash("1686820740687-426a7b9b2043"), // rice, Kseniya Nekrasova
    p10: unsplash("1723475158232-819e29803f4d"), // rice, Emma Miller
    p11: unsplash("1643622357625-c013987d90e7"), // rice in a scoop, Rens D
    p12: unsplash("1768729341217-0e11cb959252"), // turmeric
    p20: unsplash("1767978529638-ff1faefa00c5"), // tomatoes, Martins Cardoso
    p21: unsplash("1683543122945-513029986574"), // brinjal, engin akyurt
    p22: pexels(39130946), // bottle gourd
    p23: pexels(33778443), // ridge gourd, Masuma Rahaman
    p24: unsplash("1766714534617-b3cffc7f9085"), // bitter gourd, Louise Tomczak
    p25: unsplash("1772102501296-f50ad1be8d30"), // cabbage, Everest Louis
    p26: unsplash("1566842600175-97dca489844f"), // cauliflower, Irene Kredenets
    p27: unsplash("1590868309235-ea34bed7bd7f"), // carrots, Rodrigo dos Reis
    p28: pexels(34016415), // cluster beans, Pune market
    p29: unsplash("1760361571822-1984e9a5887d"), // sweet corn, Mustafa akın
    p30: unsplash("1574316071802-0d684efa7bf5"), // spinach, Shutter Sphere Collective
    p31: unsplash("1789194980416-35d3d64cc805"), // curry leaves, Sujana Rahman
    p32: unsplash("1618130070080-91f4d55a2383"), // mint, SIMON LEE
    p33: unsplash("1654151749030-9e931772e555"), // fenugreek leaves, C P
    p34: unsplash("1603833665858-e61d17a86224"), // bananas, Rodrigo dos Reis
    p35: unsplash("1517282009859-f000ec3b26fe"), // papaya, charlesdeluvio
    p36: unsplash("1536511132770-e5058c7e8c46"), // guava, Amirul Islam
    p37: unsplash("1708982553355-794739c6693e"), // watermelon, Crina-Miriam Cretu
    p38: unsplash("1785626381359-2a56d75d21ba"), // green lemons, Bishwajit Ghose
    p39: unsplash("1612869538502-b5baa439abd7"), // arhar dal (split red gram), Chandan Chaurasia
    p40: unsplash("1788629531508-c0d971473c37"), // green gram, Zoshua Colah
    p41: unsplash("1651667343153-6dc318e27e41"), // maize, Marek Studzinski
    p42: pexels(13867829), // jowar in an Indian field, Nitesh Yadav
    p43: unsplash("1759003103614-11427d946af0"), // market vegetables, Sateesh Reddy Patlolla
    p44: unsplash("1619566636858-adf3ef46400b"), // mixed fruit, Jonas Kakaroto
};

/** Photos the app used before, by product. The deploy step swaps these, and leaves any other photo alone. */
export const REPLACED_PHOTOS: Record<string, string> = {
    // All three kinds of rice bag used to share the loose rice photo.
    p9: PRODUCE_PHOTOS.p3,
    p10: PRODUCE_PHOTOS.p3,
    p11: PRODUCE_PHOTOS.p3,
    // Looked more like brown lentils than red gram.
    p39: pexels(28110938),
};
