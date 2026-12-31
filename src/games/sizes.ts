/** Big enough: the smallest thing that does the job. */
export const sizes: [string, string][] = [
  ['One server', 'With tested backups somewhere else'],
  ['Two servers and a standby', 'One can die without anyone noticing'],
  ['Several zones, managed', 'Survives the loss of a building'],
  ['Several regions', 'Survives the loss of a region, and every write gets harder'],
]
export interface Need { t: string; more: string; a: number; why: string }
export const needs: Need[] = [
  { t: 'A menu site for one restaurant', more: '200 visits a day. The owner updates it on Mondays.', a: 0, why: 'An hour of downtime costs a few visits. Everything more is work for nobody.' },
  { t: 'An internal tool for 30 people', more: 'If it is down, they do it tomorrow.', a: 0, why: 'Its users told you what an outage costs: a day of patience.' },
  { t: 'A new app with 100 daily users', more: 'Two founders. The idea may change next month.', a: 0, why: 'The scarce thing is time to find out whether anyone wants it. A backup you have restored is the only part you cannot skip.' },
  { t: 'A hospital orders its lunches here', more: '4,000 meals a day. A morning without it means people do not eat.', a: 1, why: 'The load is tiny. What an hour of downtime does is not, so a second server and a standby database earn their place.' },
  { t: 'A shop with 10,000 daily users', more: 'It earns $400 an hour. Four engineers.', a: 1, why: 'One server could carry the load. The second is there so that a dead machine or a deploy does not close the shop.' },
  { t: 'Payroll for 300 companies', more: 'Used heavily on three days a month. Late pay is a breach of contract.', a: 1, why: 'A standby and a tested failover cover it. Going further would mostly protect days on which nobody logs in.' },
  { t: 'Lunch delivery in 20 cities', more: '100,000 daily users, $15,000 an hour at noon, a team of 25.', a: 2, why: 'At this price, an hour lost with one building pays for the extra zones for a long time, and there are people to run them.' },
  { t: 'Card payments for 2,000 shops', more: 'The contract promises 99.95% a month.', a: 2, why: 'That allows about 22 minutes a month. Zones and automatic failover can keep it. A region outage can break it, and that is rarer than the mistakes a second region invites.' },
  { t: 'A video call service for companies', more: 'Users on four continents complain about delay.', a: 3, why: 'Distance is the problem, and only being closer fixes it. The media servers can live in many regions while the accounts stay in one.' },
  { t: 'Emergency dispatch for a country', more: 'It must answer when a whole region of the provider is gone.', a: 3, why: 'The requirement names the loss of a region. Here the cost and the complexity are the price of the promise.' },
  { t: 'A nightly sales report', more: 'Runs for 40 minutes. The board reads it at 9.', a: 0, why: 'If it fails at 2 there are seven hours to run it again. That is all the redundancy it needs.' },
  { t: 'A blog that is sometimes on the front page', more: '50 visits an hour, and 50,000 once a month.', a: 0, why: 'Static files behind a CDN take the spike without a second server. Make the work smaller before you add machines.' },
  { t: 'Sign-in for all of your company\'s products', more: 'When it stops, eleven products stop. 300 engineers.', a: 2, why: 'Everything depends on it, so it must be the steadiest thing you own. Several zones first. A second region is a later, separate decision.' },
  { t: 'A prototype for an investor demo', more: 'It has to work on Thursday at 3.', a: 0, why: 'One server and a rehearsal. Bring a recording as your standby.' },
]
