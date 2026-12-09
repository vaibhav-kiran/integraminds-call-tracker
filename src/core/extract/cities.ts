const CITIES = `Mumbai Delhi Bengaluru Hyderabad Ahmedabad Chennai Kolkata Pune Jaipur Surat Lucknow Kanpur Nagpur Indore
Thane Bhopal Visakhapatnam Patna Vadodara Ghaziabad Ludhiana Agra Nashik Faridabad Meerut Rajkot Varanasi Srinagar
Aurangabad Dhanbad Amritsar Allahabad Prayagraj Ranchi Howrah Coimbatore Jabalpur Gwalior Vijayawada Jodhpur Madurai
Raipur Kota Guwahati Chandigarh Solapur Mysuru Tiruchirappalli Bareilly Aligarh Tiruppur Gurugram Moradabad Jalandhar
Bhubaneswar Salem Warangal Thiruvananthapuram Bhiwandi Saharanpur Guntur Amravati Bikaner Noida Jamshedpur Bhilai
Cuttack Firozabad Kochi Dehradun Durgapur Asansol Nanded Kolhapur Ajmer Gulbarga Jamnagar Ujjain Siliguri Jhansi
Mangaluru Erode Belagavi Tirunelveli Udaipur Gandhinagar Kozhikode Thrissur Puducherry Shimla Panaji Goa Navi Mumbai
Hubli Davanagere Vellore Anand Bhavnagar Mohali Panchkula Kanpur Nellore Kollam Karnal Rohtak Hisar Sonipat Haridwar
Rishikesh Jammu Gangtok Shillong Imphal Agartala Aizawl Itanagar Kohima Port Blair Silvassa Daman Vapi Valsad
Navsari Junagadh Gandhidham Bhuj Mehsana Palanpur Karimnagar Tirupati Kakinada Rajahmundry Ongole Kurnool Anantapur
Hosur Thanjavur Karur Nagercoil Kannur Palakkad Kottayam Alappuzha Manipal Udupi Shivamogga Tumakuru Ballari Bidar`
  .split(/\s+/)
  .map((c) => c.replace(/ /g, " "));

const ALIASES: Record<string, string> = {
  bangalore: "Bengaluru",
  bombay: "Mumbai",
  gurgaon: "Gurugram",
  calcutta: "Kolkata",
  madras: "Chennai",
  mysore: "Mysuru",
  mangalore: "Mangaluru",
  trivandrum: "Thiruvananthapuram",
  cochin: "Kochi",
  pondicherry: "Puducherry",
  vizag: "Visakhapatnam",
  baroda: "Vadodara",
  "new delhi": "Delhi",
  ncr: "Delhi NCR",
  "delhi ncr": "Delhi NCR",
  calicut: "Kozhikode",
  trichy: "Tiruchirappalli",
  belgaum: "Belagavi",
  hubballi: "Hubli",
};

const LOOKUP = new Map<string, string>([
  ...CITIES.map((c) => [c.toLowerCase(), c] as [string, string]),
  ...Object.entries(ALIASES),
]);
const PATTERN = new RegExp(`\\b(${[...LOOKUP.keys()].sort((a, b) => b.length - a.length).join("|")})\\b`, "gi");

export function findCities(text: string): string[] {
  const found = [...text.matchAll(PATTERN)].map((m) => LOOKUP.get(m[1].toLowerCase())!);
  return [...new Set(found)];
}
