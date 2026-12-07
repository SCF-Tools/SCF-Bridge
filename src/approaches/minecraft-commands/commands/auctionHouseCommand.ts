import { addCommas, formatNumber, timeSince } from "../render/helperFunctions.ts";
import { renderLore } from "../render/renderItem.ts";
import getRank from "../data/stats/rank.ts";
import { warn } from "../log.ts";
import type { CommandContext } from "../command.ts";

export default {
    name: 'auction',
    aliases: ['ah', 'auctions'],
    description: 'Listed Auctions of specified user.',
    options: [
        {
            name: 'username',
            description: 'Minecraft username',
            required: false
        }
    ],

    async run(command: CommandContext) {
        const { channel, args: rawArgs, send, replyWithImages } = command;
        let { username } = command;
        const { mojang, hypixel } = command.services;
        try {
            username = rawArgs[0] || username;

            const uuid_response = await mojang.getUser(username);
            const uuid = uuid_response?.uuid;
            const nick = uuid_response?.username;

            const [auctions, seller] = await Promise.all([
                hypixel.skyblock.getAuctions(uuid),
                hypixel.getPlayer(uuid)
            ]);
            const player = seller ?? {};

            if (auctions.length === 0) {
                return send(`/${channel} This player has no active auctions.`);
            }

            const activeAuctions = auctions.filter((auction) => auction.end >= Date.now());

            let price = 0;
            const images: Buffer[] = [];

            if (activeAuctions.length === 0) {
                return send(`/${channel} This player has no active auctions.`);
            }

            for (const auction of activeAuctions) {
                let item_price = 0;

                const lore = auction.item_lore.split('\n');

                lore.push('§8§m⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯', `§7Seller: ${getRank(player)} ${player.displayname}`);

                if (auction.bin === undefined) {
                    if (auction.bids.length === 0) {
                        lore.push(`§7Starting Bid: §6${addCommas(auction.starting_bid)} coins`, `§7`);
                    } else if (auction.bids.length > 0) {
                        const topBid = auction.bids.at(-1)!;
                        const bidderUUID = topBid.bidder;
                        const bidder = (await hypixel.getPlayer(bidderUUID)) ?? {};

                        const { amount } = topBid;
                        item_price = amount ?? 0;
                        const bidOrBids = auction.bids.length === 1 ? 'bids' : 'bid';

                        lore.push(
                            `§7Bids: §a${auction.bids.length} ${bidOrBids}`,
                            `§7`,
                            `§7Top Bid: §6${amount.toLocaleString()} coins`,
                            `§7Bidder: ${getRank(bidder)} ${bidder.displayname}`,
                            `§7`
                        );
                    }
                } else {
                    lore.push(`§7Buy it now: §6${auction.starting_bid.toLocaleString()} coins`, `§7`);
                    item_price = auction.starting_bid ?? 0;
                }

                lore.push(`§7Ends in: §e${timeSince(auction.end)}`, `§7`, `§eClick to inspect`);

                if (images.length < 10) {
                    images.push(await renderLore(`§7${auction.item_name}`, lore));
                }

                price += item_price;
            }

            await replyWithImages(`${nick} has ${activeAuctions.length} auctions totalling ${formatNumber(price, 2)}`, images);
        } catch (error) {
            warn(error);
            send(`/${channel} [ERROR] ${error}`);
        }
    },
};
